import test from "node:test";
import assert from "node:assert/strict";
import { formatPakistaniNationalPhoneInput, formatPakistaniPhoneInput, normalizePakistaniPhoneForOrder, pakistaniPhoneDigits } from "./phone.ts";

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

test("checkout fixed +92 prefix accepts national, local and pasted international numbers", () => {
  for (const value of ["3139313848", "03139313848", "+923139313848", "923139313848"]) {
    const national = formatPakistaniNationalPhoneInput(value);
    assert.equal(national, "313-9313848");
    assert.equal(normalizePakistaniPhoneForOrder(`+92${national}`), "+923139313848");
  }
  assert.equal(formatPakistaniNationalPhoneInput(""), "");
  assert.equal(normalizePakistaniPhoneForOrder(`+92${formatPakistaniNationalPhoneInput("313")}`), null);
});
