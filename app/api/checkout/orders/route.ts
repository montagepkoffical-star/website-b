import { after, NextResponse } from "next/server";
import { catalogConfigured } from "../../../catalog.server";
import { normalizePakistaniPhoneForOrder } from "../../../checkout/phone";
import { formatMoney, whatsappUrl } from "../../../product-hero/utils";
import { orderMetaContext, orderUtmContext } from "./meta-capi";
import { adminConfig } from "../../orders/supabase-admin";
import { processTrackingEvents } from "../../orders/event-dispatch/worker";
import { quoteOffers } from "../../../../lib/offers";

type OrderInput = {
  channel?: unknown;
  lines?: unknown;
  fields?: unknown;
  idempotencyKey?: unknown;
  quoteTotalMinor?: unknown;
  codes?: unknown;
  click?: { fbclid?: unknown; capturedAt?: unknown; fbc?: unknown; fbp?: unknown; externalId?: unknown };
  utm?: unknown;
};
type SavedOrder = { orderId: string; orderNumber: number; totalMinor: number; currency: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as OrderInput | null;
  if (!body || !["online", "whatsapp"].includes(String(body.channel))
    || !uuid.test(String(body.idempotencyKey))
    || typeof body.quoteTotalMinor !== "number" || !Number.isSafeInteger(body.quoteTotalMinor) || body.quoteTotalMinor < 0
    || !Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 50
    || body.lines.some(line => !line || typeof line !== "object" || !uuid.test(line.variantId)
      || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999)
    || new Set(body.lines.map(line => line.variantId)).size !== body.lines.length
    || !body.fields || typeof body.fields !== "object" || Array.isArray(body.fields)
    || (body.codes !== undefined && (!Array.isArray(body.codes) || body.codes.length > 2 || body.codes.some(code => typeof code !== "string" || code.length > 32)))) {
    return NextResponse.json({ message: "Check the order details and try again." }, { status: 400 });
  }
  const contact = body.fields as Record<string, unknown>;
  const email = typeof contact.email === "string" ? contact.email.trim() : "";
  const rawPhone = typeof contact.phone === "string" ? contact.phone : "";
  const customerPhone = normalizePakistaniPhoneForOrder(rawPhone);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
  }
  if (!customerPhone) {
    return NextResponse.json({ message: "Enter a Pakistani mobile number in 0313-9313848 format." }, { status: 400 });
  }
  if (!catalogConfigured()) {
    return NextResponse.json({ message: "Ordering is temporarily unavailable." }, { status: 503 });
  }

  const base = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  let phone: string | undefined;
  if (body.channel === "whatsapp") {
    const settings = await fetch(`${base}/rest/v1/store_settings?key=in.(whatsapp_number,whatsapp_url)&select=key,value`,
      { headers: { apikey: key }, cache: "no-store" });
    if (!settings.ok) return NextResponse.json({ message: "WhatsApp ordering is temporarily unavailable." }, { status: 503 });
    const rows = await settings.json() as { key: string; value: unknown }[];
    const urlVal = rows.find(r => r.key === "whatsapp_url")?.value;
    const phoneVal = rows.find(r => r.key === "whatsapp_number")?.value;
    const candidate = typeof urlVal === "string" && whatsappUrl(urlVal, "Order")
      ? urlVal
      : typeof phoneVal === "string"
        ? phoneVal
        : undefined;
    phone = candidate;
    if (!phone || !whatsappUrl(phone, "Order"))
      return NextResponse.json({ message: "WhatsApp ordering is temporarily unavailable." }, { status: 503 });
  }

  const admin = adminConfig();
  if (!admin) return NextResponse.json({ message: "Ordering is temporarily unavailable." }, { status: 503 });
  const codes = (body.codes ?? []) as string[];
  const offers = await quoteOffers(0, codes);
  if (offers.error) return NextResponse.json({ message: offers.error, errorType: "coupon" }, { status: 400 });
  const accountEmailMatches = offers.userEmail?.toLowerCase() === email.toLowerCase();
  if (codes.length && !accountEmailMatches) return NextResponse.json({ message: "Use your account email address to redeem this coupon.", field: "email" }, { status: 400 });

  const utmContext = orderUtmContext(request, body.utm);
  const metaContext = orderMetaContext(request, body.click, utmContext);
  const baseRpcPayload = {
    p_channel: body.channel,
    p_lines: body.lines,
    p_customer: { ...contact, email, phone: customerPhone },
    p_idempotency_key: body.idempotencyKey,
    p_expected_total_minor: body.quoteTotalMinor,
    p_meta_context: metaContext,
  };

  let response = await fetch(`${base}/rest/v1/rpc/place_order_with_offers`, {
    method: "POST",
    headers: { apikey: admin.key, "content-type": "application/json" },
    body: JSON.stringify({
      ...baseRpcPayload,
      p_utm_context: utmContext ?? null,
      p_customer_id: accountEmailMatches ? offers.userId : null,
      p_codes: codes,
    }),
    cache: "no-store",
  });

  // Safe rolling-deploy fallback for guest checkout while the new offer RPC deploys.
  if (response.status === 404 && !codes.length && !offers.userId) {
    const errBody = await response.json().catch(() => ({})) as { code?: string };
    if (errBody.code === "PGRST202") {
      response = await fetch(`${base}/rest/v1/rpc/place_order_with_tracking`, {
        method: "POST",
        headers: { apikey: admin.key, "content-type": "application/json" },
        body: JSON.stringify({ ...baseRpcPayload, p_utm_context: utmContext ?? null }),
        cache: "no-store",
      });
      if (response.status === 404) {
        const oldSignature = await response.json().catch(() => ({})) as { code?: string };
        if (oldSignature.code === "PGRST202") response = await fetch(`${base}/rest/v1/rpc/place_order_with_tracking`, {
          method: "POST", headers: { apikey: admin.key, "content-type": "application/json" },
          body: JSON.stringify(baseRpcPayload), cache: "no-store",
        });
      }
    } else {
      return NextResponse.json(
        { message: "Order could not be saved. Please check your details and try again." },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { message?: string };
    const changed = error.message === "Order total changed";
    const unavailable = error.message === "Item is unavailable";
    return NextResponse.json({ message: changed ? "Prices changed. Refresh your cart and try again."
      : unavailable ? "An item is unavailable at this quantity. Refresh your cart."
      : "Order could not be saved. Please check your details and try again." },
    { status: changed || unavailable ? 409 : 503, headers: { "cache-control": "no-store" } });
  }

  const saved = await response.json() as SavedOrder;
  after(() => processTrackingEvents().catch(() => undefined));
  const link = phone ? whatsappUrl(phone,
    `Hello MontagePK, I placed order #${saved.orderNumber} for ${formatMoney(saved.totalMinor, saved.currency)}. Please confirm it.`) : undefined;
  return NextResponse.json({ orderId: saved.orderId, orderNumber: saved.orderNumber, totalMinor: saved.totalMinor,
    currency: saved.currency, whatsappUrl: link ?? null }, { headers: { "cache-control": "no-store" } });
}
