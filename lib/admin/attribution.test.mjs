import assert from "node:assert/strict";
import test from "node:test";
import { aggregateAttribution, extractOrderAttribution, formatPlacementDisplay } from "./attribution.ts";

test("aggregateAttribution computes COD confirmation/cancellation rates, revenue share, and dimensions", () => {
  const orders = [
    {
      id: "1",
      channel: "online",
      status: "confirmed",
      total_minor: 90000,
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "wipes_launch",
      utm_content: "hook_a",
      utm_term: "lahore_broad",
      utm_placement: "Instagram_Reels",
      ad_campaign_id: "111",
      landing_path: "/products/car-wipes",
    },
    {
      id: "2",
      channel: "whatsapp",
      status: "fulfilled",
      total_minor: 150000,
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "wipes_launch",
      utm_content: "hook_a",
      utm_term: "lahore_broad",
      utm_placement: "Instagram_Reels",
      ad_campaign_id: "111",
      landing_path: "/products/car-wipes",
    },
    {
      id: "3",
      channel: "online",
      status: "cancelled",
      total_minor: 75000,
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "wipes_launch",
      utm_content: "hook_b",
      utm_term: "karachi_lal",
      utm_placement: "Facebook_Mobile_Feed",
    },
    {
      id: "4",
      channel: "online",
      status: "confirmed",
      total_minor: 60000,
      meta_context: { fbclid: "IwAR999" },
    },
    {
      id: "5",
      channel: "whatsapp",
      status: "pending",
      total_minor: 80000,
    },
  ];

  const summary = aggregateAttribution(orders);
  assert.equal(summary.totalOrders, 5);
  assert.equal(summary.confirmedOrders, 3);
  assert.equal(summary.fulfilledOrders, 1);
  assert.equal(summary.pendingOrders, 1);
  assert.equal(summary.cancelledOrders, 1);
  assert.equal(summary.netSalesMinor, 300000);
  assert.equal(summary.utmTrackedOrders, 3);
  assert.equal(summary.utmTrackedSalesMinor, 240000);
  assert.equal(summary.utmCoveragePct, 60);
  assert.equal(summary.utmSalesSharePct, 80);
  assert.equal(summary.metaNoUtmOrders, 1);
  assert.equal(summary.directOrders, 1);

  assert.equal(summary.topCampaign?.label, "wipes_launch");
  assert.equal(summary.topCampaign?.totalOrders, 3);
  assert.equal(summary.topCampaign?.confirmedOrders, 2);
  assert.equal(summary.topCampaign?.cancelledOrders, 1);
  assert.equal(summary.topCampaign?.whatsappOrders, 1);
  assert.equal(summary.topCampaign?.onlineOrders, 2);
  assert.equal(summary.topCampaign?.netSalesMinor, 240000);
  assert.equal(summary.topCampaign?.confirmationRatePct, 66.7);
  assert.equal(summary.topCampaign?.cancellationRatePct, 33.3);
  assert.equal(summary.topCampaign?.fulfillmentRatePct, 50);

  assert.equal(summary.topCreative?.label, "hook_a");
  assert.equal(summary.topCreative?.confirmationRatePct, 100);
  assert.equal(summary.topPlacement?.label, "Instagram Reels");

  // Every dimension must sum to all 5 orders and 300,000 net sales
  for (const dim of ["campaign", "creative", "adset", "placement", "source", "medium", "landing"]) {
    const rows = summary.byDimension[dim];
    assert.equal(
      rows.reduce((s, r) => s + r.totalOrders, 0),
      5,
      `dimension ${dim} totalOrders`,
    );
    assert.equal(
      rows.reduce((s, r) => s + r.netSalesMinor, 0),
      300000,
      `dimension ${dim} netSalesMinor`,
    );
  }
});

test("extractOrderAttribution falls back to meta_context.utm when dedicated columns are null", () => {
  const attr = extractOrderAttribution({
    id: "fallback-1",
    channel: "online",
    status: "confirmed",
    total_minor: 100000,
    meta_context: {
      fbclid: "IwAR1",
      utm: {
        lastTouch: {
          utmSource: "instagram",
          utmCampaign: "rolling_deploy_test",
          utmPlacement: "Instagram_Stories",
        },
      },
    },
  });
  assert.equal(attr.hasUtm, true);
  assert.equal(attr.utmSource, "instagram");
  assert.equal(attr.utmCampaign, "rolling_deploy_test");
  assert.equal(formatPlacementDisplay(attr.utmPlacement), "Instagram Stories");
});
