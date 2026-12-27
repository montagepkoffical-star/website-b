export const ADMIN_TIMEZONE = "Asia/Karachi";
const PKT_OFFSET_MINUTES = 5 * 60;
const DAY_MS = 86_400_000;
const MAX_CUSTOM_DAYS = 366;

export type DatePreset = "today" | "yesterday" | "7d" | "30d" | "this_month" | "custom";

export type ResolvedDateRange = {
  preset: DatePreset;
  label: string;
  startDate: string;
  endDate: string;
  startUtcISO: string;
  endExclusiveUtcISO: string;
  prevStartDate: string;
  prevEndDate: string;
  prevStartUtcISO: string;
  prevEndExclusiveUtcISO: string;
  dayCount: number;
  bucketGranularity: "day" | "week";
  valid: boolean;
  error?: string;
};

export type StatusTone = "success" | "warning" | "info" | "danger" | "neutral";

export type BadgeMeta = {
  label: string;
  tone: StatusTone;
};

export type OrderRecordForMetrics = {
  id: string;
  order_number: number;
  status: string;
  channel: string;
  total_minor: number;
  currency: string;
  customer_name: string;
  created_at: string;
};

export type OrderItemForMetrics = {
  order_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  line_total_minor: number;
};

export type SalesBucket = {
  bucketKey: string;
  label: string;
  fullLabel: string;
  netSalesMinor: number;
  orderCount: number;
};

export function toPktDateKey(utcDate: Date): string {
  const shifted = new Date(utcDate.getTime() + PKT_OFFSET_MINUTES * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return { year: y, month: m, day: d };
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) throw new Error(`Invalid date key: ${dateKey}`);
  const utc = Date.UTC(parsed.year, parsed.month - 1, parsed.day) + deltaDays * DAY_MS;
  const next = new Date(utc);
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export function dateKeyStartUtcISO(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) throw new Error(`Invalid date key: ${dateKey}`);
  // Asia/Karachi is permanently UTC+05:00 (no DST)
  const utcMs = Date.UTC(parsed.year, parsed.month - 1, parsed.day) - PKT_OFFSET_MINUTES * 60_000;
  return new Date(utcMs).toISOString();
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const s = parseDateKey(startDate);
  const e = parseDateKey(endDate);
  if (!s || !e) return 0;
  const sMs = Date.UTC(s.year, s.month - 1, s.day);
  const eMs = Date.UTC(e.year, e.month - 1, e.day);
  return Math.floor((eMs - sMs) / DAY_MS) + 1;
}

export function formatShortDate(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(utc);
}

export function resolveDateRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): ResolvedDateRange {
  const now = input.now ?? new Date();
  const today = toPktDateKey(now);
  const rawPreset = input.preset ?? "30d";
  const preset: DatePreset =
    rawPreset === "today" ||
    rawPreset === "yesterday" ||
    rawPreset === "7d" ||
    rawPreset === "30d" ||
    rawPreset === "this_month" ||
    rawPreset === "custom"
      ? rawPreset
      : "30d";

  let startDate = addDaysToDateKey(today, -29);
  let endDate = today;
  let label = "Last 30 days";
  let valid = true;
  let error: string | undefined;

  if (preset === "today") {
    startDate = today;
    endDate = today;
    label = "Today";
  } else if (preset === "yesterday") {
    startDate = addDaysToDateKey(today, -1);
    endDate = startDate;
    label = "Yesterday";
  } else if (preset === "7d") {
    startDate = addDaysToDateKey(today, -6);
    endDate = today;
    label = "Last 7 days";
  } else if (preset === "this_month") {
    const parsed = parseDateKey(today)!;
    startDate = `${parsed.year}-${String(parsed.month).padStart(2, "0")}-01`;
    endDate = today;
    label = "This month";
  } else if (preset === "custom") {
    const fromOk = input.from ? parseDateKey(input.from) : null;
    const toOk = input.to ? parseDateKey(input.to) : null;
    if (!fromOk || !toOk) {
      valid = false;
      error = "Choose valid start and end dates.";
    } else if (input.from! > input.to!) {
      valid = false;
      error = "Start date must be on or before end date.";
    } else {
      const span = diffDaysInclusive(input.from!, input.to!);
      if (span > MAX_CUSTOM_DAYS) {
        valid = false;
        error = `Date range cannot exceed ${MAX_CUSTOM_DAYS} days.`;
      } else {
        startDate = input.from!;
        endDate = input.to!;
        label = `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
      }
    }
  }

  const dayCount = Math.max(1, diffDaysInclusive(startDate, endDate));
  const endExclusiveDate = addDaysToDateKey(endDate, 1);
  const prevEndDate = addDaysToDateKey(startDate, -1);
  const prevStartDate = addDaysToDateKey(startDate, -dayCount);

  return {
    preset: valid ? preset : "30d",
    label,
    startDate,
    endDate,
    startUtcISO: dateKeyStartUtcISO(startDate),
    endExclusiveUtcISO: dateKeyStartUtcISO(endExclusiveDate),
    prevStartDate,
    prevEndDate,
    prevStartUtcISO: dateKeyStartUtcISO(prevStartDate),
    prevEndExclusiveUtcISO: dateKeyStartUtcISO(startDate),
    dayCount,
    bucketGranularity: dayCount > 45 ? "week" : "day",
    valid,
    error,
  };
}

export function formatAdminMoney(minor: number, currency: string, compactDecimals = true): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "PKR";
  const hasFraction = minor % 100 !== 0;
  const fractionDigits = compactDecimals && !hasFraction ? 0 : 2;
  return new Intl.NumberFormat(safeCurrency === "PKR" ? "en-PK" : undefined, {
    style: "currency",
    currency: safeCurrency,
    currencyDisplay: safeCurrency === "PKR" ? "narrowSymbol" : "symbol",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(minor / 100);
}

export function formatAdminDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-PK", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: ADMIN_TIMEZONE,
  }).format(date);
}

export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function isNetSalesEligible(status: string): boolean {
  return status === "confirmed" || status === "fulfilled";
}

export function isCountedOrder(status: string): boolean {
  return status !== "cancelled";
}

export function aggregateOrderMetrics(
  orders: OrderRecordForMetrics[],
  range: ResolvedDateRange,
): {
  netSalesMinor: number;
  totalOrders: number;
  eligibleSalesOrders: number;
  averageOrderValueMinor: number | null;
  series: SalesBucket[];
} {
  let netSalesMinor = 0;
  let totalOrders = 0;
  let eligibleSalesOrders = 0;

  const bucketMap = new Map<string, SalesBucket>();
  const dayKeys: string[] = [];
  for (let i = 0; i < range.dayCount; i++) {
    const key = addDaysToDateKey(range.startDate, i);
    dayKeys.push(key);
  }

  if (range.bucketGranularity === "day") {
    for (const key of dayKeys) {
      const short = formatShortDate(key);
      bucketMap.set(key, {
        bucketKey: key,
        label: short,
        fullLabel: short,
        netSalesMinor: 0,
        orderCount: 0,
      });
    }
  } else {
    for (let i = 0; i < dayKeys.length; i += 7) {
      const weekStart = dayKeys[i];
      const weekEnd = dayKeys[Math.min(i + 6, dayKeys.length - 1)];
      const short = formatShortDate(weekStart);
      bucketMap.set(weekStart, {
        bucketKey: weekStart,
        label: short,
        fullLabel: `${short} – ${formatShortDate(weekEnd)}`,
        netSalesMinor: 0,
        orderCount: 0,
      });
    }
  }

  const weekStarts = [...bucketMap.keys()];
  const resolveBucketKey = (dateKey: string): string | undefined => {
    if (range.bucketGranularity === "day") return dateKey;
    for (let i = weekStarts.length - 1; i >= 0; i--) {
      if (dateKey >= weekStarts[i]) return weekStarts[i];
    }
    return weekStarts[0];
  };

  for (const order of orders) {
    if (isCountedOrder(order.status)) {
      totalOrders += 1;
    }
    if (isNetSalesEligible(order.status)) {
      netSalesMinor += order.total_minor;
      eligibleSalesOrders += 1;
      const dateKey = toPktDateKey(new Date(order.created_at));
      const bKey = resolveBucketKey(dateKey);
      const bucket = bKey ? bucketMap.get(bKey) : undefined;
      if (bucket) {
        bucket.netSalesMinor += order.total_minor;
        bucket.orderCount += 1;
      }
    }
  }

  return {
    netSalesMinor,
    totalOrders,
    eligibleSalesOrders,
    averageOrderValueMinor:
      eligibleSalesOrders > 0 ? Math.round(netSalesMinor / eligibleSalesOrders) : null,
    series: [...bucketMap.values()],
  };
}

export function aggregateBestSellers(
  items: OrderItemForMetrics[],
  eligibleOrderIds: Set<string>,
  mediaByProductId: Map<string, string>,
  limit = 3,
): {
  productId: string;
  name: string;
  imageUrl: string | null;
  unitsSold: number;
  netProductSalesMinor: number;
}[] {
  const byProduct = new Map<
    string,
    { productId: string; name: string; unitsSold: number; netProductSalesMinor: number }
  >();

  for (const item of items) {
    if (!eligibleOrderIds.has(item.order_id)) continue;
    const existing = byProduct.get(item.product_id);
    if (existing) {
      existing.unitsSold += item.quantity;
      existing.netProductSalesMinor += item.line_total_minor;
    } else {
      byProduct.set(item.product_id, {
        productId: item.product_id,
        name: item.product_name,
        unitsSold: item.quantity,
        netProductSalesMinor: item.line_total_minor,
      });
    }
  }

  return [...byProduct.values()]
    .sort(
      (a, b) =>
        b.unitsSold - a.unitsSold ||
        b.netProductSalesMinor - a.netProductSalesMinor ||
        a.productId.localeCompare(b.productId),
    )
    .slice(0, limit)
    .map((entry) => ({
      ...entry,
      imageUrl: mediaByProductId.get(entry.productId) ?? null,
    }));
}

export function getOrderStatusMeta(status: string): BadgeMeta {
  switch (status) {
    case "pending":
      return { label: "Pending", tone: "warning" };
    case "confirmed":
      return { label: "Confirmed", tone: "info" };
    case "fulfilled":
      return { label: "Fulfilled", tone: "success" };
    case "cancelled":
      return { label: "Cancelled", tone: "danger" };
    default:
      return { label: status ? status : "Unknown", tone: "neutral" };
  }
}

export function getPaymentStatusMeta(orderStatus: string): BadgeMeta {
  switch (orderStatus) {
    case "pending":
    case "confirmed":
      return { label: "Unpaid (COD)", tone: "warning" };
    case "fulfilled":
      return { label: "Collected", tone: "success" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}
