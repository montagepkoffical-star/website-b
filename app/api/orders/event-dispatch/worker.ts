import { createHash } from "node:crypto";
import { adminFetch, type OrderRow } from "../supabase-admin";

type TrackingEvent = {
  id: string; order_id: string; event_name: "OrderSubmitted" | "Purchase";
  event_time: string; event_id: string; claimed_at: string; attempts: number;
};
type Item = { variant_id: string; quantity: number; line_total_minor: number };
const hash = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
const normalizeGeo = (value: string | null | undefined) => (value ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
function normalizeCountryIso(value: string | null | undefined): string {
  const cleaned = (value ?? "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (!cleaned || cleaned === "pakistan" || cleaned === "pk" || cleaned === "pak") return "pk";
  return cleaned.slice(0, 2);
}
const select = "id,order_number,channel,status,currency,total_minor,customer_email,customer_phone,customer_name,city,province,postal_code,country,meta_context";

async function mark(event: TrackingEvent, update: Record<string, unknown>) {
  const response = await adminFetch(
    `order_tracking_events?id=eq.${encodeURIComponent(event.id)}&status=eq.processing` +
    `&claimed_at=eq.${encodeURIComponent(event.claimed_at)}`,
    { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(update) },
  );
  if (!response.ok || (await response.json() as unknown[]).length !== 1) throw new Error("Event state update failed");
}

async function deliver(event: TrackingEvent) {
  const orderResponse = await adminFetch(`orders?id=eq.${encodeURIComponent(event.order_id)}&select=${select}&limit=1`);
  if (!orderResponse.ok) throw new Error(`Order lookup failed: ${orderResponse.status}`);
  const order = (await orderResponse.json() as OrderRow[])[0];
  if (!order) throw new Error("Order is missing");
  if (event.event_name === "Purchase" && order.status === "cancelled") {
    await mark(event, { status: "failed", last_error: "Cancelled before Purchase delivery" });
    return "skipped cancelled order";
  }
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) throw new Error("Meta CAPI token is missing");
  const itemResponse = await adminFetch(`order_items?order_id=eq.${encodeURIComponent(order.id)}&select=variant_id,quantity,line_total_minor`);
  if (!itemResponse.ok) throw new Error(`Order items lookup failed: ${itemResponse.status}`);
  const items = await itemResponse.json() as Item[];
  const context = order.meta_context || {};
  const phone = order.customer_phone.replace(/\D/g, "");
  const nameParts = order.customer_name.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0];
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;
  const city = normalizeGeo(order.city);
  const province = normalizeGeo(order.province);
  const postal = normalizeGeo(order.postal_code);
  const country = normalizeCountryIso(order.country);
  const externalId = context.externalId || (phone ? hash(`mpk:${phone}`) : hash(`mpk:${order.customer_email}`));

  const data = {
    event_name: event.event_name,
    event_time: Math.floor(new Date(event.event_time).getTime() / 1000),
    event_id: event.event_id,
    action_source: "website",
    event_source_url: context.sourceUrl || new URL("/checkout", process.env.SITE_URL || "https://montagepk.com").toString(),
    user_data: {
      em: [hash(order.customer_email)],
      ph: phone ? [hash(phone)] : undefined,
      fn: firstName ? [hash(firstName)] : undefined,
      ln: lastName ? [hash(lastName)] : undefined,
      ct: city ? [hash(city)] : undefined,
      st: province ? [hash(province)] : undefined,
      zp: postal ? [hash(postal)] : undefined,
      country: country ? [hash(country)] : undefined,
      external_id: externalId ? [externalId] : undefined,
      client_ip_address: context.ip,
      client_user_agent: context.userAgent,
      fbp: context.fbp,
      fbc: context.fbc,
    },
    custom_data: {
      order_id: String(order.order_number),
      order_channel: order.channel,
      content_type: "product",
      content_ids: items.map(item => item.variant_id),
      contents: items.map(item => ({ id: item.variant_id, quantity: item.quantity, item_price: item.line_total_minor / item.quantity / 100 })),
      ...(event.event_name === "Purchase" ? { currency: order.currency, value: order.total_minor / 100 } : {}),
    },
  };
  const response = await fetch("https://graph.facebook.com/v25.0/879231076673243/events", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ data: [data], access_token: token,
      ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}) }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json().catch(() => ({})) as { events_received?: number; fbtrace_id?: string };
  const responseDetails = {
    match_keys_sent: Object.entries(data.user_data).filter(([, value]) => value !== undefined && value !== null && value !== "").map(([key]) => key),
    meta_http_status: response.status,
    meta_events_received: typeof result.events_received === "number" ? result.events_received : null,
    meta_trace_id: typeof result.fbtrace_id === "string" ? result.fbtrace_id.slice(0, 100) : null,
  };
  if (!response.ok || result.events_received !== 1) {
    await mark(event, responseDetails).catch(() => undefined);
    throw new Error(`Meta rejected event: ${response.status}`);
  }
  const sentUpdate = { status: "sent", sent_at: new Date().toISOString(), last_error: null };
  try {
    await mark(event, { ...responseDetails, ...sentUpdate });
  } catch {
    // Keep delivery safe while the additive health migration is being applied.
    await mark(event, sentUpdate);
  }
  return "sent";
}

export async function processTrackingEvents() {
  const claim = await adminFetch("rpc/claim_order_tracking_events", {
    method: "POST", body: JSON.stringify({ p_limit: 20 }),
  }).catch(() => null);
  if (!claim?.ok) throw new Error("Event claim unavailable");
  const events = await claim.json() as TrackingEvent[];
  const results: { id: string; result: string }[] = [];
  for (const event of events) {
    try { results.push({ id: event.id, result: await deliver(event) }); }
    catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      const attempts = event.attempts;
      const backoffMinutes = Math.min(60, 2 ** Math.min(attempts, 6));
      await mark(event, { status: attempts >= 10 ? "failed" : "pending", last_error: message.slice(0, 250),
        next_attempt_at: new Date(Date.now() + backoffMinutes * 60000).toISOString() }).catch(() => undefined);
      results.push({ id: event.id, result: "retry needed" });
    }
  }
  return { claimed: events.length, results };
}
