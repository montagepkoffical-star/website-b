import test from "node:test";
import assert from "node:assert/strict";
import { resolveVariant, formatMoney, discountPercent, whatsappUrl } from "./utils.ts";

const product = {
  options: [{ id: "size" }, { id: "color" }],
  variants: [
    { id: "one", choices: { size: "large", color: "teal" }, priceMinor: 2199 },
    { id: "two", choices: { size: "small", color: "pink" }, priceMinor: 1799 },
  ],
};
test("resolves only a complete real combination", () => {
  assert.equal(resolveVariant(product, { size: "large", color: "teal" })?.id, "one");
  assert.equal(resolveVariant(product, { size: "large" }), undefined);
  assert.equal(resolveVariant(product, { size: "large", color: "pink" }), undefined);
});
test("prices and discounts use integer minor units", () => {
  assert.match(formatMoney(2199, "EUR"), /21.99/);
  assert.match(formatMoney(649799, "PKR"), /PKR\s*6,497\.99$/);
  assert.equal(discountPercent(2199, 2699), 19);
  assert.equal(discountPercent(2199, 2000), undefined);
  assert.equal(2199 * 3, 6597);
});
test("WhatsApp link validates phone and encodes message", () => {
  assert.equal(whatsappUrl("+12345678901", "Bottle & teal"), "https://wa.me/12345678901?text=Bottle%20%26%20teal");
  assert.equal(whatsappUrl("https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0", "Hello"), "https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0");
  assert.equal(whatsappUrl("invalid", "Message"), undefined);
});
