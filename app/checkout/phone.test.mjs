import test from "node:test";
import assert from "node:assert/strict";
import { formatPakistaniPhoneInput, normalizePakistaniPhoneForOrder, pakistaniPhoneDigits } from "./phone.ts";

test("formats Pakistani mobile numbers into 03XX-XXXXXXX with automatic hyphen and 11-digit cap", () => {
  assert.equal(formatPakistaniPhoneInput("0313"), "0313");
  assert.equal(formatPakistaniPhoneInput("03139"), "0313-9");
  assert.equal(formatPakistaniPhoneInput("03139313848"), "0313-9313848");
  assert.equal(formatPakistaniPhoneInput("0313-9313848999"), "0313-9313848");
  assert.equal(formatPakistaniPhoneInput("0313-"), "0313");
  assert.equal(formatPakistaniPhoneInput("+923139313848"), "0313-9313848");
  assert.equal(formatPakistaniPhoneInput("923139313848"), "0313-9313848");
  assert.equal(formatPakistaniPhoneInput("0313abc9313xyz848"), "0313-9313848");
});

test("normalizes valid Pakistani numbers to +923XXXXXXXXX and 923XXXXXXXXX", () => {
  assert.equal(normalizePakistaniPhoneForOrder("0313-9313848"), "+923139313848");
  assert.equal(normalizePakistaniPhoneForOrder("03139313848"), "+923139313848");
  assert.equal(normalizePakistaniPhoneForOrder("+923139313848"), "+923139313848");
  assert.equal(normalizePakistaniPhoneForOrder("923139313848"), "+923139313848");
  assert.equal(pakistaniPhoneDigits("0313-9313848"), "923139313848");
  assert.equal(normalizePakistaniPhoneForOrder("0313-931384"), null);
  assert.equal(normalizePakistaniPhoneForOrder("0413-9313848"), null);
});
