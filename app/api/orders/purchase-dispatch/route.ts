import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { adminFetch, type OrderRow } from "../supabase-admin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const select = "id,order_number,status,confirmed_at,currency,total_minor,customer_email,customer_phone,customer_name,meta_context,meta_purchase_claimed_at,meta_purchase_sent_at";
const hash = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

function sameSecret(given: string | null, expected: string | undefined) {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function dispatch(id: string) {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) throw new Error("Meta CAPI configuration is missing");
  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const claimedAt = new Date().toISOString();
  const claim = await adminFetch(
    `orders?id=eq.${encodeURIComponent(id)}&confirmed_at=not.is.null&meta_purchase_sent_at=is.null` +
    `&or=(meta_purchase_claimed_at.is.null,meta_purchase_claimed_at.lt.${encodeURIComponent(cutoff)})&select=${select}`,
    { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ meta_purchase_claimed_at: claimedAt }) },
  );
  if (!claim.ok) throw new Error(`Purchase claim failed: ${claim.status}`);
  const order = (await claim.json() as OrderRow[])[0];
  if (!order) return "already claimed or sent";

  const parts = order.customer_name.trim().split(/\s+/);
  const phone = order.customer_phone.replace(/\D/g, "");
  const context = order.meta_context || {};
  const payload = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(new Date(order.confirmed_at || claimedAt).getTime() / 1000),
      event_id: `purchase-${order.id}`,
      action_source: "website",
      event_source_url: new URL("/checkout", process.env.SITE_URL || "https://montagepk.com").toString(),
      user_data: {
        em: [hash(order.customer_email)],
        ph: phone ? [hash(phone)] : undefined,
        fn: parts[0] ? [hash(parts[0])] : undefined,
        client_user_agent: context.userAgent,
        client_ip_address: context.ip,
        fbp: context.fbp,
        fbc: context.fbc,
      },
      custom_data: {
        currency: order.currency,
        value: order.total_minor / 100,
        order_id: String(order.order_number),
      },
    }],
    access_token: token,
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  };

  try {
    const response = await fetch("https://graph.facebook.com/v25.0/879231076673243/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json().catch(() => ({})) as { events_received?: number };
    if (!response.ok || result.events_received !== 1) throw new Error(`Meta Purchase rejected: ${response.status}`);
    const marked = await adminFetch(`orders?id=eq.${encodeURIComponent(id)}&meta_purchase_claimed_at=eq.${encodeURIComponent(claimedAt)}`, {
      method: "PATCH",
      body: JSON.stringify({ meta_purchase_sent_at: new Date().toISOString() }),
    });
    if (!marked.ok) throw new Error(`Purchase sent but marking failed: ${marked.status}`);
    return "sent";
  } catch (error) {
    console.error("Meta Purchase delivery failed", error instanceof Error ? error.message : "unknown error");
    await adminFetch(`orders?id=eq.${encodeURIComponent(id)}&meta_purchase_claimed_at=eq.${encodeURIComponent(claimedAt)}&meta_purchase_sent_at=is.null`, {
      method: "PATCH",
      body: JSON.stringify({ meta_purchase_claimed_at: null }),
    }).catch(() => undefined);
    throw error;
  }
}

export async function POST(request: Request) {
  if (!sameSecret(request.headers.get("x-order-webhook-secret"), process.env.ORDER_WEBHOOK_SECRET))
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const payload = await request.json().catch(() => null) as { type?: string; record?: { id?: string; status?: string }; old_record?: { status?: string } } | null;
  if (payload?.type !== "UPDATE" || payload.record?.status !== "confirmed"
    || payload.old_record?.status === "confirmed" || !uuid.test(String(payload.record.id))) {
    return NextResponse.json({ skipped: true });
  }
  try {
    const result = await dispatch(payload.record.id!);
    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ message: "Purchase delivery pending retry" }, { status: 503 });
  }
}

export async function GET(request: Request) {
  if (!sameSecret(request.headers.get("authorization"), `Bearer ${process.env.CRON_SECRET || ""}`)
    || !process.env.CRON_SECRET) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const response = await adminFetch(`orders?confirmed_at=not.is.null&meta_purchase_sent_at=is.null&select=id&order=confirmed_at.asc&limit=25`);
    if (!response.ok) throw new Error(`Purchase retry lookup failed: ${response.status}`);
    const orders = await response.json() as { id: string }[];
    const results = [];
    for (const order of orders) {
      try { results.push({ id: order.id, result: await dispatch(order.id) }); }
      catch { results.push({ id: order.id, result: "retry needed" }); }
    }
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Purchase retry failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ message: "Purchase retry unavailable" }, { status: 503 });
  }
}
