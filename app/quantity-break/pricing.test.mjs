import test from "node:test";
import assert from "node:assert/strict";
import { quantityQuote, validBreaks, STORE_QUANTITY_BREAKS } from "./pricing.ts";

test("store offer gives 10 percent for two and 15 percent for three or more", () => {
  assert.equal(quantityQuote(15400, 1, STORE_QUANTITY_BREAKS)?.totalMinor, 15400);
  assert.equal(quantityQuote(15400, 2, STORE_QUANTITY_BREAKS)?.totalMinor, 27720);
  assert.equal(quantityQuote(15400, 3, STORE_QUANTITY_BREAKS)?.totalMinor, 39270);
  assert.equal(quantityQuote(15400, 4, STORE_QUANTITY_BREAKS)?.totalMinor, 52360);
});

const tiers = [{ minimum: 1, percentOff: 0 }, { minimum: 2, percentOff: 10 }, { minimum: 3, percentOff: 20 }];
test("fixture thresholds and totals use one unit rounding rule", () => {
  for (const [quantity, total, unit] of [[1, 2000, 2000], [2, 3600, 1800], [3, 4800, 1600], [4, 6400, 1600], [5, 8000, 1600]]) {
    const quote = quantityQuote(2000, quantity, tiers);
    assert.equal(quote?.totalMinor, total);
    assert.equal(quote?.unitMinor, unit);
  }
  assert.equal(quantityQuote(1999, 3, tiers)?.totalMinor, 4797);
});
test("invalid configuration never creates an offer", () => {
  assert.deepEqual(validBreaks([]), []);
  assert.deepEqual(validBreaks([{ minimum: 1, percentOff: 10 }]), []);
  assert.deepEqual(validBreaks([{ minimum: 1, percentOff: 0 }, { minimum: 2, percentOff: -10 }]), []);
  assert.equal(quantityQuote(2000, 2, undefined), null);
});
test("cart fixture keeps gross subtotal and discount separate", () => {
  const teal = quantityQuote(2000, 2, tiers);
  const pink = quantityQuote(2499, 1, [{ minimum: 1, percentOff: 0 }]);
  assert.ok(teal && pink);
  const gross = teal.regularMinor + pink.regularMinor;
  const discount = teal.savingsMinor + pink.savingsMinor;
  assert.equal(gross, 6499);
  assert.equal(discount, 400);
  assert.equal(gross - discount, 6099);
  assert.equal(teal.totalMinor + pink.totalMinor, 6099);
});

test("PKR bundle quotes round discounted totals to whole rupees", () => {
  const cases = [
    [74900, 1, 74900, 0],
    [74900, 2, 134800, 15000],
    [74900, 3, 191000, 33700],
    [89900, 1, 89900, 0],
    [89900, 2, 161800, 18000],
    [89900, 3, 229200, 40500],
  ];
  for (const [baseMinor, quantity, totalMinor, savingsMinor] of cases) {
    const quote = quantityQuote(baseMinor, quantity, STORE_QUANTITY_BREAKS, "PKR");
    assert.ok(quote);
    assert.equal(quote.totalMinor, totalMinor);
    assert.equal(quote.savingsMinor, savingsMinor);
    assert.equal(quote.regularMinor - quote.totalMinor, savingsMinor);
  }
});
