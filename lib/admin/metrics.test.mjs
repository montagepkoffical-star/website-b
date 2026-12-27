import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregateBestSellers,
  aggregateOrderMetrics,
  formatAdminMoney,
  getOrderStatusMeta,
  getPaymentStatusMeta,
  percentChange,
  resolveDateRange,
  toPktDateKey,
} from "./metrics.ts";

test("PKT timezone boundary maps UTC 19:00+ to next calendar day", () => {
  // 2026-12-26T19:30:00Z is 2026-12-27 00:30 PKT
  assert.equal(toPktDateKey(new Date("2026-12-26T19:30:00.000Z")), "2026-12-27");
  // 2026-12-26T18:59:59Z is 2026-12-26 23:59:59 PKT
  assert.equal(toPktDateKey(new Date("2026-12-26T18:59:59.000Z")), "2026-12-26");
});

test("resolveDateRange validates presets, invalid ranges, and previous comparable window", () => {
  const fixedNow = new Date("2026-12-27T09:00:00.000Z"); // 14:00 PKT on Dec 27
  const r7 = resolveDateRange({ preset: "7d", now: fixedNow });
  assert.equal(r7.valid, true);
  assert.equal(r7.startDate, "2026-12-21");
  assert.equal(r7.endDate, "2026-12-27");
  assert.equal(r7.dayCount, 7);
  assert.equal(r7.prevStartDate, "2026-12-14");
  assert.equal(r7.prevEndDate, "2026-12-20");

  const invalid = resolveDateRange({ preset: "custom", from: "2026-12-28", to: "2026-12-20", now: fixedNow });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.error);
});

test("aggregateOrderMetrics excludes pending/cancelled from net sales and matches chart sum", () => {
  const fixedNow = new Date("2026-12-27T09:00:00.000Z");
  const range = resolveDateRange({ preset: "7d", now: fixedNow });
  const orders = [
    {
      id: "o1",
      order_number: 1001,
      status: "confirmed",
      channel: "online",
      total_minor: 245000,
      currency: "PKR",
      customer_name: "Ahmed",
      created_at: "2026-12-27T06:00:00.000Z",
    },
    {
      id: "o2",
      order_number: 1002,
      status: "fulfilled",
      channel: "whatsapp",
      total_minor: 155000,
      currency: "PKR",
      customer_name: "Sara",
      created_at: "2026-12-25T10:00:00.000Z",
    },
    {
      id: "o3",
      order_number: 1003,
      status: "pending",
      channel: "whatsapp",
      total_minor: 99900,
      currency: "PKR",
      customer_name: "Usman",
      created_at: "2026-12-27T07:00:00.000Z",
    },
    {
      id: "o4",
      order_number: 1004,
      status: "cancelled",
      channel: "online",
      total_minor: 50000,
      currency: "PKR",
      customer_name: "Ali",
      created_at: "2026-12-26T10:00:00.000Z",
    },
  ];
  const result = aggregateOrderMetrics(orders, range);
  assert.equal(result.netSalesMinor, 400000);
  assert.equal(result.totalOrders, 3); // excludes cancelled
  assert.equal(result.eligibleSalesOrders, 2);
  assert.equal(result.averageOrderValueMinor, 200000);
  assert.equal(result.series.length, 7);
  const chartSum = result.series.reduce((sum, b) => sum + b.netSalesMinor, 0);
  assert.equal(chartSum, result.netSalesMinor);
});

test("percentChange never divides by zero and AOV is null on empty cohort", () => {
  assert.equal(percentChange(100, 0), null);
  assert.equal(percentChange(150, 100), 50);
  const empty = aggregateOrderMetrics([], resolveDateRange({ preset: "7d" }));
  assert.equal(empty.averageOrderValueMinor, null);
});

test("aggregateBestSellers ranks by units desc then revenue and attaches thumbnails", () => {
  const ranked = aggregateBestSellers(
    [
      { order_id: "o1", product_id: "p1", product_name: "Tap Light", quantity: 2, line_total_minor: 30000 },
      { order_id: "o2", product_id: "p1", product_name: "Tap Light", quantity: 3, line_total_minor: 45000 },
      { order_id: "o1", product_id: "p2", product_name: "Tea Infuser", quantity: 4, line_total_minor: 80000 },
      { order_id: "o3", product_id: "p2", product_name: "Tea Infuser", quantity: 9, line_total_minor: 180000 }, // pending order excluded
    ],
    new Set(["o1", "o2"]),
    new Map([["p1", "https://example.com/p1.webp"]]),
    3,
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].productId, "p1");
  assert.equal(ranked[0].unitsSold, 5);
  assert.equal(ranked[0].imageUrl, "https://example.com/p1.webp");
  assert.equal(ranked[1].imageUrl, null);
});

test("payment and order badges stay separated and handle unknown values", () => {
  assert.deepEqual(getPaymentStatusMeta("confirmed"), { label: "Unpaid (COD)", tone: "warning" });
  assert.deepEqual(getOrderStatusMeta("confirmed"), { label: "Confirmed", tone: "info" });
  assert.deepEqual(getOrderStatusMeta("weird"), { label: "weird", tone: "neutral" });
  assert.match(formatAdminMoney(12845000, "PKR"), /128,450/);
});
