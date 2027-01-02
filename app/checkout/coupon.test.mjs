import test from "node:test";
import assert from "node:assert/strict";
import { checkCoupon } from "./coupon.ts";

test("incorrect coupon never enters accepted order codes", async () => {
  const accepted = [];
  const result = await checkCoupon([], accepted, "WRONG", () => { throw new Error("No network needed"); });
  assert.equal(result.ok, false);
  assert.match(result.message, /incorrect/);
  assert.deepEqual(accepted, []);
});
test("rejected second coupon preserves the existing valid coupon", async () => {
  const accepted = ["REVIEW20-ABC123"];
  const result = await checkCoupon([], accepted, "SAVE15-ABCDEF", async () => Response.json({ message: "This coupon is unavailable for your account." }, { status: 400 }));
  assert.equal(result.ok, false);
  assert.deepEqual(accepted, ["REVIEW20-ABC123"]);
  assert.match(result.message, /still order/);
});
test("valid coupon uses server confirmed codes and reduced total", async () => {
  const result = await checkCoupon([{ variantId: "product", quantity: 1 }], [], " review20-abc123 ", async (url, init) => {
    assert.deepEqual(JSON.parse(init.body).codes, ["REVIEW20-ABC123"]);
    return Response.json({ totalMinor: 71920, couponDiscountMinor: 17980 });
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.codes, ["REVIEW20-ABC123"]);
  assert.equal(result.quote.totalMinor, 71920);
});
test("coupon network failure remains local and leaves accepted codes untouched", async () => {
  const accepted = [];
  const result = await checkCoupon([], accepted, "SAVE15-ABCDEF", async () => { throw new Error("Offline"); });
  assert.equal(result.ok, false);
  assert.match(result.message, /still order/);
  assert.deepEqual(accepted, []);
});
