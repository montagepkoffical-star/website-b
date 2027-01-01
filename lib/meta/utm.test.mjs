import assert from "node:assert/strict";
import test from "node:test";
import {
  extractReferrerHost,
  extractUtmTouchFromSearch,
  formatUtmPlacement,
  mergeUtmAttribution,
  mergeUtmStates,
  parseUtmCookie,
  resolveOrderUtmView,
  serializeUtmCookie,
} from "./utm.ts";

test("extractUtmTouchFromSearch captures standard UTMs, placement fallback, and Meta IDs", () => {
  const nowMs = 1798401500000;
  const touch = extractUtmTouchFromSearch(
    "?utm_source=meta&utm_medium=paid_social&utm_campaign=car_wipes_launch&utm_content=reel_hook_1&utm_term=lahore_broad&placement=Instagram_Reels&campaign_id=120201&adset_id=120202&ad_id=120203",
    {
      pathname: "/products/car-interior-cleaning-wipes-80-pack",
      referrer: "https://l.instagram.com/?u=https%3A%2F%2Fmontagepk.com",
      currentHost: "montagepk.com",
      nowMs,
    },
  );

  assert.deepEqual(touch, {
    utmSource: "meta",
    utmMedium: "paid_social",
    utmCampaign: "car_wipes_launch",
    utmContent: "reel_hook_1",
    utmTerm: "lahore_broad",
    utmPlacement: "Instagram_Reels",
    adCampaignId: "120201",
    adsetId: "120202",
    adId: "120203",
    landingPath: "/products/car-interior-cleaning-wipes-80-pack",
    referrerHost: "l.instagram.com",
    capturedAt: nowMs,
  });
});

test("mergeUtmAttribution preserves first-touch UTMs, updates last-touch, and never overwrites with direct visits", () => {
  const t1 = 1798401500000;
  const t2 = t1 + 3_600_000;
  const t3 = t2 + 3_600_000;

  const ad1 = extractUtmTouchFromSearch("?utm_source=meta&utm_campaign=camp_a&utm_content=ad_1", {
    pathname: "/products/wipes",
    nowMs: t1,
  });
  const s1 = mergeUtmAttribution(undefined, ad1, t1);
  assert.equal(s1?.firstTouch?.utmCampaign, "camp_a");
  assert.equal(s1?.lastTouch?.utmCampaign, "camp_a");

  // Subsequent checkout navigation with no UTMs must NOT erase ad1
  const checkoutNav = extractUtmTouchFromSearch("", {
    pathname: "/checkout",
    captureDirectLanding: true,
    nowMs: t2,
  });
  const s2 = mergeUtmAttribution(s1, checkoutNav, t2);
  assert.equal(s2?.firstTouch?.utmCampaign, "camp_a");
  assert.equal(s2?.lastTouch?.utmCampaign, "camp_a");

  // Later click on ad_2 updates lastTouch while keeping firstTouch
  const ad2 = extractUtmTouchFromSearch("?utm_source=instagram&utm_campaign=camp_b&utm_content=ad_2", {
    pathname: "/products/tea-infuser",
    nowMs: t3,
  });
  const s3 = mergeUtmAttribution(s2, ad2, t3);
  assert.equal(s3?.firstTouch?.utmCampaign, "camp_a");
  assert.equal(s3?.firstTouch?.utmContent, "ad_1");
  assert.equal(s3?.lastTouch?.utmCampaign, "camp_b");
  assert.equal(s3?.lastTouch?.utmContent, "ad_2");
});

test("serializeUtmCookie and parseUtmCookie round-trip safely and reject malformed cookies", () => {
  const nowMs = Date.now();
  const state = mergeUtmAttribution(
    undefined,
    extractUtmTouchFromSearch("?utm_source=meta&utm_campaign=spring&utm_content=video_2", {
      pathname: "/",
      nowMs,
    }),
    nowMs,
  );
  assert.ok(state);
  const serialized = serializeUtmCookie(state);
  const parsed = parseUtmCookie(serialized, nowMs);
  assert.equal(parsed?.lastTouch?.utmCampaign, "spring");
  assert.equal(parseUtmCookie("not-json", nowMs), undefined);
  assert.equal(parseUtmCookie("{\"firstTouch\":{\"utmSource\":\"\"}}", nowMs), undefined);
});

test("extractReferrerHost strips www and ignores same-site referrer", () => {
  assert.equal(extractReferrerHost("https://www.google.com/search?q=wipes", "montagepk.com"), "google.com");
  assert.equal(extractReferrerHost("https://montagepk.com/products", "www.montagepk.com"), undefined);
  assert.equal(extractReferrerHost("javascript:alert(1)", "montagepk.com"), undefined);
});

test("formatUtmPlacement and resolveOrderUtmView classify UTM, Meta no-UTM, and Direct orders cleanly", () => {
  assert.equal(formatUtmPlacement("Instagram_Reels"), "Instagram Reels");
  assert.equal(formatUtmPlacement("ig"), "Instagram");

  const utmOrder = resolveOrderUtmView({
    utm_source: "meta",
    utm_campaign: "wipes_80",
    utm_content: "ugc_1",
    utm_placement: "Instagram_Reels",
  });
  assert.equal(utmOrder.sourceBucket, "meta_utm");
  assert.equal(utmOrder.sourceLabel, "meta");
  assert.equal(utmOrder.hasUtm, true);

  const fbclidOnly = resolveOrderUtmView({
    meta_context: { fbclid: "IwAR12345" },
  });
  assert.equal(fbclidOnly.sourceBucket, "meta_no_utm");
  assert.equal(fbclidOnly.sourceLabel, "Meta (no UTM)");
  assert.equal(fbclidOnly.hasMetaClick, true);

  const direct = resolveOrderUtmView({});
  assert.equal(direct.sourceBucket, "direct");
  assert.equal(direct.sourceLabel, "Direct / Organic");
});

test("mergeUtmStates orders touches chronologically so stale storage never overwrites a newer cookie", () => {
  const t1 = 1798401500000;
  const t2 = t1 + 86_400_000;

  const olderStorage = mergeUtmAttribution(
    undefined,
    extractUtmTouchFromSearch("?utm_source=meta&utm_campaign=camp_old&utm_content=ad_old", {
      pathname: "/products/wipes",
      nowMs: t1,
    }),
    t1,
  );
  const newerCookie = mergeUtmAttribution(
    olderStorage,
    extractUtmTouchFromSearch("?utm_source=meta&utm_campaign=camp_new&utm_content=ad_new&utm_placement=Instagram_Reels", {
      pathname: "/products/wipes",
      nowMs: t2,
    }),
    t2,
  );

  // Even when stale localStorage is passed as secondary (or primary), newer click remains lastTouch
  const merged = mergeUtmStates(newerCookie, olderStorage, t2 + 1000);
  assert.equal(merged?.firstTouch?.utmCampaign, "camp_old");
  assert.equal(merged?.lastTouch?.utmCampaign, "camp_new");
  assert.equal(merged?.lastTouch?.utmContent, "ad_new");

  // Multi-touch cookie round-trip keeps both firstTouch and lastTouch for real Meta campaigns
  assert.ok(merged);
  const roundTrip = parseUtmCookie(serializeUtmCookie(merged), t2 + 1000);
  assert.equal(roundTrip?.firstTouch?.utmCampaign, "camp_old");
  assert.equal(roundTrip?.lastTouch?.utmCampaign, "camp_new");
});

test("cookie serialization preserves separate clicks with the same campaign tags", () => {
  const firstAt = 1798401500000;
  const lastAt = firstAt + 86_400_000;
  const state = {
    firstTouch: { utmSource: "meta", utmCampaign: "winter_wipes", capturedAt: firstAt },
    lastTouch: { utmSource: "meta", utmCampaign: "winter_wipes", capturedAt: lastAt },
    updatedAt: lastAt,
  };
  const restored = parseUtmCookie(serializeUtmCookie(state), lastAt + 1000);
  assert.equal(restored?.firstTouch?.capturedAt, firstAt);
  assert.equal(restored?.lastTouch?.capturedAt, lastAt);
});
