import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregateBestSellers,
  aggregateOrderMetrics,
  isNetSalesEligible,
  percentChange,
  type OrderItemForMetrics,
  type OrderRecordForMetrics,
  type ResolvedDateRange,
  type SalesBucket,
} from "./metrics";

export type OverviewMetricsData = {
  netSalesMinor: number;
  totalOrders: number;
  pendingOrdersCurrent: number;
  averageOrderValueMinor: number | null;
  comparison: {
    netSalesPct: number | null;
    totalOrdersPct: number | null;
    aovPct: number | null;
  };
};

export type AttentionCounts = {
  newOrders: number;
  toDispatch: number;
  lowStockProducts: number;
};

export type RecentOrderSummary = {
  id: string;
  orderNumber: number;
  customerName: string;
  totalMinor: number;
  currency: string;
  status: string;
  channel: string;
  createdAt: string;
};

export type BestSellerSummary = {
  productId: string;
  name: string;
  imageUrl: string | null;
  unitsSold: number;
  netProductSalesMinor: number;
};

export type OverviewDashboardData = {
  currency: string;
  lowStockThreshold: number;
  range: ResolvedDateRange;
  asOfISO: string;
  metrics: OverviewMetricsData | null;
  series: SalesBucket[];
  attention: AttentionCounts | null;
  recentOrders: RecentOrderSummary[] | null;
  bestSellers: BestSellerSummary[] | null;
  errors: {
    metrics?: string;
    comparison?: string;
    attention?: string;
    recentOrders?: string;
    bestSellers?: string;
  };
};

function resolveMediaUrl(row: {
  storage_bucket: string | null;
  storage_path: string | null;
  external_url: string | null;
}): string | null {
  if (row.external_url) return row.external_url;
  const base = process.env.SUPABASE_URL;
  if (base && row.storage_bucket && row.storage_path) {
    return `${base}/storage/v1/object/public/${row.storage_bucket}/${row.storage_path}`;
  }
  return null;
}

export async function getStoreCurrencyAndThreshold(supabase: SupabaseClient): Promise<{
  currency: string;
  lowStockThreshold: number;
  whatsappNumber: string | null;
  whatsappUrl: string | null;
  storefrontName: string;
}> {
  const [storeRes, adminRes] = await Promise.all([
    supabase.from("store_settings").select("key, value"),
    supabase.from("admin_settings").select("key, value"),
  ]);

  let currency = "PKR";
  let whatsappNumber: string | null = null;
  let whatsappUrl: string | null = null;
  let storefrontName = "MONTAGEPK";
  for (const row of storeRes.data ?? []) {
    if (row.key === "supported_currency" && typeof row.value === "string" && /^[A-Z]{3}$/.test(row.value)) {
      currency = row.value;
    }
    if (row.key === "whatsapp_number" && typeof row.value === "string") {
      whatsappNumber = row.value;
    }
    if (row.key === "whatsapp_url" && typeof row.value === "string") {
      whatsappUrl = row.value;
    }
    if (row.key === "storefront_name" && typeof row.value === "string" && row.value.trim()) {
      storefrontName = row.value.trim();
    }
  }

  let lowStockThreshold = 5;
  for (const row of adminRes.data ?? []) {
    if (row.key === "low_stock_threshold" && typeof row.value === "number" && Number.isInteger(row.value) && row.value >= 0) {
      lowStockThreshold = row.value;
    }
  }

  return { currency, lowStockThreshold, whatsappNumber, whatsappUrl, storefrontName };
}

export async function getAttentionCounts(
  supabase: SupabaseClient,
  lowStockThreshold: number,
): Promise<AttentionCounts> {
  const [pendingRes, confirmedRes, variantsRes] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
    supabase
      .from("product_variants")
      .select("product_id, stock_quantity, availability_status, inventory_mode, is_active, products!inner(status)")
      .eq("is_active", true)
      .eq("products.status", "active"),
  ]);

  if (pendingRes.error) throw new Error(pendingRes.error.message);
  if (confirmedRes.error) throw new Error(confirmedRes.error.message);
  if (variantsRes.error) throw new Error(variantsRes.error.message);

  const lowStockProductIds = new Set<string>();
  for (const v of variantsRes.data ?? []) {
    const out = v.availability_status === "out_of_stock";
    const trackedLow =
      v.inventory_mode === "tracked" &&
      typeof v.stock_quantity === "number" &&
      v.stock_quantity <= lowStockThreshold;
    if (out || trackedLow) {
      lowStockProductIds.add(v.product_id);
    }
  }

  return {
    newOrders: pendingRes.count ?? 0,
    toDispatch: confirmedRes.count ?? 0,
    lowStockProducts: lowStockProductIds.size,
  };
}

export async function getOverviewDashboardData(
  supabase: SupabaseClient,
  range: ResolvedDateRange,
): Promise<OverviewDashboardData> {
  const { currency, lowStockThreshold } = await getStoreCurrencyAndThreshold(supabase);
  const asOfISO = new Date().toISOString();

  const [
    currentOrdersRes,
    prevOrdersRes,
    attentionRes,
    recentOrdersRes,
  ] = await Promise.allSettled([
    supabase
      .from("orders")
      .select("id, order_number, status, channel, total_minor, currency, customer_name, created_at")
      .gte("created_at", range.startUtcISO)
      .lt("created_at", range.endExclusiveUtcISO)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("orders")
      .select("id, order_number, status, channel, total_minor, currency, customer_name, created_at")
      .gte("created_at", range.prevStartUtcISO)
      .lt("created_at", range.prevEndExclusiveUtcISO),
    getAttentionCounts(supabase, lowStockThreshold),
    supabase
      .from("orders")
      .select("id, order_number, customer_name, total_minor, currency, status, channel, created_at")
      .gte("created_at", range.startUtcISO)
      .lt("created_at", range.endExclusiveUtcISO)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(5),
  ]);

  const errors: OverviewDashboardData["errors"] = {};

  let attention: AttentionCounts | null = null;
  if (attentionRes.status === "fulfilled") {
    attention = attentionRes.value;
  } else {
    errors.attention = "Could not load backlog alerts.";
  }

  let currentOrders: OrderRecordForMetrics[] = [];
  let metrics: OverviewMetricsData | null = null;
  let series: SalesBucket[] = [];

  if (currentOrdersRes.status === "fulfilled" && !currentOrdersRes.value.error) {
    currentOrders = (currentOrdersRes.value.data ?? []) as OrderRecordForMetrics[];
    const agg = aggregateOrderMetrics(currentOrders, range);
    series = agg.series;

    let comparison = {
      netSalesPct: null as number | null,
      totalOrdersPct: null as number | null,
      aovPct: null as number | null,
    };

    if (prevOrdersRes.status === "fulfilled" && !prevOrdersRes.value.error) {
      const prevOrders = (prevOrdersRes.value.data ?? []) as OrderRecordForMetrics[];
      const prevAgg = aggregateOrderMetrics(prevOrders, range);
      comparison = {
        netSalesPct: percentChange(agg.netSalesMinor, prevAgg.netSalesMinor),
        totalOrdersPct: percentChange(agg.totalOrders, prevAgg.totalOrders),
        aovPct:
          agg.averageOrderValueMinor !== null && prevAgg.averageOrderValueMinor !== null
            ? percentChange(agg.averageOrderValueMinor, prevAgg.averageOrderValueMinor)
            : null,
      };
    } else {
      errors.comparison = "Prior period comparison unavailable.";
    }

    metrics = {
      netSalesMinor: agg.netSalesMinor,
      totalOrders: agg.totalOrders,
      pendingOrdersCurrent: attention?.newOrders ?? 0,
      averageOrderValueMinor: agg.averageOrderValueMinor,
      comparison,
    };
  } else {
    errors.metrics = "Could not load sales and order metrics.";
  }

  let recentOrders: RecentOrderSummary[] | null = null;
  if (recentOrdersRes.status === "fulfilled" && !recentOrdersRes.value.error) {
    recentOrders = (recentOrdersRes.value.data ?? []).map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      customerName: row.customer_name || "Guest",
      totalMinor: row.total_minor,
      currency: row.currency || currency,
      status: row.status,
      channel: row.channel,
      createdAt: row.created_at,
    }));
  } else {
    errors.recentOrders = "Could not load recent orders.";
  }

  let bestSellers: BestSellerSummary[] | null = null;
  if (currentOrdersRes.status === "fulfilled" && !currentOrdersRes.value.error) {
    const eligibleIds = currentOrders.filter((o) => isNetSalesEligible(o.status)).map((o) => o.id);
    if (!eligibleIds.length) {
      bestSellers = [];
    } else {
      const itemsRes = await supabase
        .from("order_items")
        .select("order_id, product_id, product_name, quantity, line_total_minor")
        .in("order_id", eligibleIds);

      if (itemsRes.error) {
        errors.bestSellers = "Could not load best-selling products.";
      } else {
        const items = (itemsRes.data ?? []) as OrderItemForMetrics[];
        const productIds = [...new Set(items.map((item) => item.product_id))];
        const mediaMap = new Map<string, string>();
        if (productIds.length) {
          const mediaRes = await supabase
            .from("product_media")
            .select("product_id, storage_bucket, storage_path, external_url, is_primary, sort_order, media_type")
            .in("product_id", productIds)
            .eq("media_type", "image")
            .order("is_primary", { ascending: false })
            .order("sort_order", { ascending: true });

          for (const m of mediaRes.data ?? []) {
            if (!mediaMap.has(m.product_id)) {
              const url = resolveMediaUrl(m);
              if (url) mediaMap.set(m.product_id, url);
            }
          }
        }
        bestSellers = aggregateBestSellers(items, new Set(eligibleIds), mediaMap, 3);
      }
    }
  } else {
    errors.bestSellers = "Could not load best-selling products.";
  }

  return {
    currency,
    lowStockThreshold,
    range,
    asOfISO,
    metrics,
    series,
    attention,
    recentOrders,
    bestSellers,
    errors,
  };
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export type AdminSearchResults = {
  orders: { id: string; orderNumber: number; customerName: string; totalMinor: number; currency: string; status: string }[];
  products: { id: string; name: string; slug: string; status: string }[];
  categories: { id: string; name: string; slug: string }[];
};

export async function searchAdminRecords(
  supabase: SupabaseClient,
  rawQuery: string,
): Promise<AdminSearchResults> {
  const q = rawQuery.trim().slice(0, 80);
  if (!q) return { orders: [], products: [], categories: [] };
  const safe = escapeIlike(q);
  const numericOrder = /^\d+$/.test(q.replace(/^#/, "")) ? Number(q.replace(/^#/, "")) : null;

  const ordersQuery = supabase
    .from("orders")
    .select("id, order_number, customer_name, total_minor, currency, status")
    .order("created_at", { ascending: false })
    .limit(5);

  if (numericOrder !== null && Number.isSafeInteger(numericOrder)) {
    ordersQuery.or(`order_number.eq.${numericOrder},customer_name.ilike.%${safe}%`);
  } else {
    ordersQuery.or(`customer_name.ilike.%${safe}%,customer_email.ilike.%${safe}%,customer_phone.ilike.%${safe}%`);
  }

  const [ordersRes, productsRes, categoriesRes] = await Promise.all([
    ordersQuery,
    supabase
      .from("products")
      .select("id, name, slug, status")
      .ilike("name", `%${safe}%`)
      .order("name", { ascending: true })
      .limit(5),
    supabase
      .from("categories")
      .select("id, name, slug")
      .ilike("name", `%${safe}%`)
      .order("name", { ascending: true })
      .limit(5),
  ]);

  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (productsRes.error) throw new Error(productsRes.error.message);
  if (categoriesRes.error) throw new Error(categoriesRes.error.message);

  return {
    orders: (ordersRes.data ?? []).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerName: o.customer_name,
      totalMinor: o.total_minor,
      currency: o.currency,
      status: o.status,
    })),
    products: productsRes.data ?? [],
    categories: categoriesRes.data ?? [],
  };
}
