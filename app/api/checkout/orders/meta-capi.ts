import { createHash } from "node:crypto";

const pixelId = "879231076673243";
const hash = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

function cookie(request: Request, name: string) {
  const part = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${name}=`));
  return part?.slice(name.length + 1);
}

export function orderMetaContext(request: Request) {
  return {
    userAgent: request.headers.get("user-agent") || undefined,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined,
    fbp: cookie(request, "_fbp"),
    fbc: cookie(request, "_fbc"),
  };
}

export async function sendOrderLead(request: Request, order: {
  orderId: string; orderNumber: number; totalMinor: number; currency: string;
}, fields: Record<string, unknown>) {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) return;

  const email = String(fields.email ?? "").trim();
  const phone = String(fields.phone ?? "").replace(/\D/g, "");
  const name = String(fields.fullName ?? "").trim().split(/\s+/)[0];
  const context = orderMetaContext(request);
  const sourceUrl = new URL("/checkout", process.env.SITE_URL || request.url).toString();
  const userData = {
    em: email ? [hash(email)] : undefined,
    ph: phone ? [hash(phone)] : undefined,
    fn: name ? [hash(name)] : undefined,
    client_ip_address: context.ip,
    client_user_agent: context.userAgent,
    fbp: context.fbp,
    fbc: context.fbc,
  };
  const payload = {
    data: [{
      event_name: "Lead",
      event_time: Math.floor(Date.now() / 1000),
      event_id: `order-${order.orderId}`,
      action_source: "website",
      event_source_url: sourceUrl,
      user_data: userData,
      custom_data: {
        currency: order.currency,
        value: order.totalMinor / 100,
        order_id: String(order.orderNumber),
      },
    }],
    access_token: token,
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  };

  try {
    const response = await fetch(`https://graph.facebook.com/v25.0/${pixelId}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) console.error("Meta CAPI Lead delivery failed", response.status);
  } catch {
    console.error("Meta CAPI Lead delivery failed");
  }
}
