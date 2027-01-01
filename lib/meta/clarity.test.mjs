import assert from "node:assert/strict";
import test from "node:test";
import { flushClarityEvents, tagClarityOrder, trackClarityEvent } from "../../app/clarity.client.ts";

test("storefront funnel events wait for Clarity and omit contact details", () => {
  const calls = [];
  globalThis.window = { location: { pathname: "/checkout" } };
  try {
    trackClarityEvent("CheckoutStarted");
    tagClarityOrder("order-123", "whatsapp");
    trackClarityEvent("OrderSubmitted");
    window.clarity = (...args) => calls.push(args);
    flushClarityEvents();
    assert.deepEqual(calls, [
      ["event", "CheckoutStarted"],
      ["set", "order_id", "order-123"],
      ["set", "order_channel", "whatsapp"],
      ["event", "OrderSubmitted"],
    ]);
  } finally {
    delete globalThis.window;
  }
});

test("admin pages do not send Clarity events", () => {
  const calls = [];
  globalThis.window = { location: { pathname: "/admin/orders" }, clarity: (...args) => calls.push(args) };
  try {
    trackClarityEvent("CheckoutStarted");
    tagClarityOrder("order-123", "online");
    flushClarityEvents();
    assert.deepEqual(calls, []);
  } finally {
    delete globalThis.window;
  }
});
