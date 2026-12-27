import assert from "node:assert/strict";
import test from "node:test";
import {
  FB_COOKIE_PATTERN,
  EXTERNAL_ID_PATTERN,
  resolveAttributionCookies,
} from "./cookies.ts";

test("generates valid externalId, _fbp, and _fbc when fbclid is present", () => {
  const plan = resolveAttributionCookies({
    fbclid: "IwAR123_abc-XYZ",
    nowMs: 1798401500000,
  });
  assert.match(plan.externalId, EXTERNAL_ID_PATTERN);
  assert.match(plan.fbp, FB_COOKIE_PATTERN);
  assert.equal(plan.fbc, "fb.1.1798401500000.IwAR123_abc-XYZ");
});

test("preserves existing valid cookies and only updates _fbc on a new fbclid", () => {
  const plan = resolveAttributionCookies({
    existingExternalId: "mpk_existing123456",
    existingFbp: "fb.1.1700000000000.9876543210",
    existingFbc: "fb.1.1700000000000.OLD_CLICK",
    fbclid: "NEW_CLICK_999",
    nowMs: 1798401600000,
  });
  assert.equal(plan.externalId, "mpk_existing123456");
  assert.equal(plan.fbp, "fb.1.1700000000000.9876543210");
  assert.equal(plan.fbc, "fb.1.1798401600000.NEW_CLICK_999");
});

test("rejects malformed fbclid/cookie values safely", () => {
  const plan = resolveAttributionCookies({
    existingExternalId: "bad;id",
    existingFbp: "not-an-fbp",
    fbclid: "bad value with spaces",
    nowMs: 1798401700000,
  });
  assert.match(plan.externalId, EXTERNAL_ID_PATTERN);
  assert.notEqual(plan.externalId, "bad;id");
  assert.match(plan.fbp, FB_COOKIE_PATTERN);
  assert.equal(plan.fbc, undefined);
});
