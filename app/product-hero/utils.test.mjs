import test from "node:test";
import assert from "node:assert/strict";
import { resolveVariant, formatMoney, discountPercent, whatsappUrl, parseDescriptionBlocks } from "./utils.ts";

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
  assert.match(formatMoney(74900, "PKR"), /PKR\s*749$/);
  assert.match(formatMoney(134800, "PKR"), /PKR\s*1,348$/);
  assert.match(formatMoney(1873, "PKR"), /PKR\s*18\.73$/);
  assert.match(formatMoney(1124, "PKR"), /PKR\s*11\.24$/);
  assert.equal(discountPercent(2199, 2699), 19);
  assert.equal(discountPercent(2199, 2000), undefined);
  assert.equal(2199 * 3, 6597);
});
test("WhatsApp link validates phone and encodes message", () => {
  assert.equal(whatsappUrl("+12345678901", "Bottle & teal"), "https://wa.me/12345678901?text=Bottle%20%26%20teal");
  assert.equal(whatsappUrl("https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0", "Hello"), "https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0");
  assert.equal(whatsappUrl("invalid", "Message"), undefined);
});
test("parseDescriptionBlocks structures paragraphs, headings, and lists", () => {
  assert.deepEqual(parseDescriptionBlocks("   "), []);
  assert.deepEqual(parseDescriptionBlocks("Simple single sentence."), [
    { type: "paragraph", text: "Simple single sentence." },
  ]);
  const structured = parseDescriptionBlocks(
    "Keep Your Little One Warm!\n\nKey Features\n\n- Pack of 6: Includes six tops.\n- Infant Size: Designed for infants.\n\nPackage Includes\n\n- 6 × Infant Wool High-Neck Tops\n\nA useful essential!"
  );
  assert.deepEqual(structured, [
    { type: "paragraph", text: "Keep Your Little One Warm!" },
    { type: "heading", text: "Key Features" },
    {
      type: "list",
      items: [
        { label: "Pack of 6", text: "Includes six tops." },
        { label: "Infant Size", text: "Designed for infants." },
      ],
    },
    { type: "heading", text: "Package Includes" },
    {
      type: "list",
      items: [{ text: "6 × Infant Wool High-Neck Tops" }],
    },
    { type: "paragraph", text: "A useful essential!" },
  ]);
});
