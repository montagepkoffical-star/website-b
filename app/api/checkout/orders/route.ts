import { NextResponse } from "next/server";
import { catalogConfigured } from "../../../catalog.server";
import { formatMoney, whatsappUrl } from "../../../product-hero/utils";
import { orderMetaContext, sendOrderLead } from "./meta-capi";
import { adminConfig, adminFetch } from "../../orders/supabase-admin";

type OrderInput = {
  channel?: unknown;
  lines?: unknown;
  fields?: unknown;
  idempotencyKey?: unknown;
  quoteTotalMinor?: unknown;
};
type SavedOrder = { orderId: string; orderNumber: number; totalMinor: number; currency: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as OrderInput | null;
  if (!body || !["online", "whatsapp"].includes(String(body.channel))
    || !uuid.test(String(body.idempotencyKey))
    || typeof body.quoteTotalMinor !== "number" || !Number.isSafeInteger(body.quoteTotalMinor) || body.quoteTotalMinor < 0
    || !Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 50
    || body.lines.some(line => !line || typeof line !== "object" || !uuid.test(line.variantId)
      || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999)
    || new Set(body.lines.map(line => line.variantId)).size !== body.lines.length
    || !body.fields || typeof body.fields !== "object" || Array.isArray(body.fields)) {
    return NextResponse.json({ message: "Check the order details and try again." }, { status: 400 });
  }
  if (!catalogConfigured()) {
    return NextResponse.json({ message: "Ordering is temporarily unavailable." }, { status: 503 });
  }

  const base = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  let phone: string | undefined;
  if (body.channel === "whatsapp") {
    const settings = await fetch(`${base}/rest/v1/store_settings?key=eq.whatsapp_number&select=value&limit=1`,
      { headers: { apikey: key }, cache: "no-store" });
    if (!settings.ok) return NextResponse.json({ message: "WhatsApp ordering is temporarily unavailable." }, { status: 503 });
    const rows = await settings.json() as { value: unknown }[];
    phone = typeof rows[0]?.value === "string" ? rows[0].value : undefined;
    if (!phone || !whatsappUrl(phone, "Order"))
      return NextResponse.json({ message: "WhatsApp ordering is temporarily unavailable." }, { status: 503 });
  }

  const response = await fetch(`${base}/rest/v1/rpc/place_order`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify({
      p_channel: body.channel,
      p_lines: body.lines,
      p_customer: body.fields,
      p_idempotency_key: body.idempotencyKey,
      p_expected_total_minor: body.quoteTotalMinor,
    }),
    cache: "no-store",
  });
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
  if (adminConfig()) {
    try {
      const contextResponse = await adminFetch(`orders?id=eq.${encodeURIComponent(saved.orderId)}`, {
        method: "PATCH",
        body: JSON.stringify({ meta_context: orderMetaContext(request) }),
      });
      if (!contextResponse.ok) console.error("Could not save Meta order context", contextResponse.status);
    } catch {
      console.error("Could not save Meta order context");
    }
  }
  await sendOrderLead(request, saved, body.fields as Record<string, unknown>);
  const link = phone ? whatsappUrl(phone,
    `Hello MontagePK, I placed order #${saved.orderNumber} for ${formatMoney(saved.totalMinor, saved.currency)}. Please confirm it.`) : undefined;
  return NextResponse.json({ orderId: saved.orderId, orderNumber: saved.orderNumber, totalMinor: saved.totalMinor,
    currency: saved.currency, whatsappUrl: link ?? null }, { headers: { "cache-control": "no-store" } });
}
