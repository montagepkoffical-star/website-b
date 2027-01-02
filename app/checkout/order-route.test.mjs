import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { normalizePakistaniPhoneForOrder } from "./phone.ts";

function route(offers) {
  const calls = [];
  const modules = {
    "next/server": { NextResponse: { json: Response.json }, after() {} },
    "../../../catalog.server": { catalogConfigured: () => true },
    "../../../checkout/phone": { normalizePakistaniPhoneForOrder },
    "../../../product-hero/utils": { formatMoney: () => "PKR 899", whatsappUrl: () => "https://wa.me/923000000000?text=test" },
    "./meta-capi": { orderMetaContext: () => ({}), orderUtmContext: () => null },
    "../../orders/supabase-admin": { adminConfig: () => ({ key: "test", base: "https://example.com" }) },
    "../../orders/event-dispatch/worker": { processTrackingEvents() {} },
    "../../../../lib/offers": { quoteOffers: async () => offers },
  };
  const exports = {};
  const source = ts.transpileModule(readFileSync(new URL("../api/checkout/orders/route.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(source, { exports, require: id => { assert.ok(modules[id], id); return modules[id]; }, process: { env: { SUPABASE_URL: "https://example.com", SUPABASE_PUBLISHABLE_KEY: "test" } }, URL, Response, fetch: async (url, options) => {
    if (url.includes("store_settings")) return Response.json([{ key: "whatsapp_number", value: "923000000000" }]);
    calls.push(JSON.parse(options.body));
    return Response.json({ orderId: "test-order", orderNumber: 123, totalMinor: 89900, currency: "PKR" });
  } });
  return { post: exports.POST, calls };
}
function request(channel, email, codes = []) {
  return new Request("https://example.com/api/checkout/orders", { method: "POST", body: JSON.stringify({ channel, lines: [{ variantId: "ff96d81c-e38c-5551-ae19-f8e13ce681f6", quantity: 1 }], fields: { fullName: "TEST DO NOT FULFIL", email, phone: "+923000000000", street: "Test", city: "Lahore", province: "Punjab", country: "Pakistan", postalCode: "" }, quoteTotalMinor: 89900, idempotencyKey: "00000000-0000-4000-8000-000000000001", codes }) });
}
for (const channel of ["online", "whatsapp"]) test(`${channel}: unrelated signed-in admin does not block guest order`, async () => {
  const { post, calls } = route({ userId: "admin", userEmail: "admin@example.com" });
  const result = await post(request(channel, "fake-test@example.com"));
  assert.equal(result.status, 200);
  assert.equal(calls[0].p_customer_id, null);
  assert.equal(calls[0].p_customer.postalCode, "");
  const saved = await result.json();
  assert.equal(saved.orderNumber, 123);
  assert.equal(!!saved.whatsappUrl, channel === "whatsapp");
});
test("matching account remains associated with its order", async () => {
  const { post, calls } = route({ userId: "customer", userEmail: "customer@example.com" });
  assert.equal((await post(request("online", "CUSTOMER@example.com"))).status, 200);
  assert.equal(calls[0].p_customer_id, "customer");
});
test("personal coupon with a different email gives a field error before saving", async () => {
  const { post, calls } = route({ userId: "customer", userEmail: "customer@example.com" });
  const response = await post(request("online", "other@example.com", ["REVIEW20-ABC123"]));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).field, "email");
  assert.equal(calls.length, 0);
});
