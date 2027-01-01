import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregateAttribution,
  extractOrderAttribution,
  type AttributionOverviewSummary,
  type OrderForAttribution,
} from "./attribution";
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
  sourceLabel: string;
  utmCampaign: string | null;
};

export type BestSellerSummary = {
  productId: string;
  name: string;
  imageUrl: string | null;
  unitsSold: number;
  netProductSalesMinor: number;
};

export type OverviewAttributionHighlight = {
  utmTrackedOrders: number;
  totalOrders: number;
  utmCoveragePct: number;
  utmTrackedSalesMinor: number;
  utmSalesSharePct: number;
  metaNoUtmOrders: number;
  topCampaigns: {
    key: string;
    label: string;
    sourceLabel: string | null;
    totalOrders: number;
    confirmedOrders: number;
    confirmationRatePct: number;
    netSalesMinor: number;
    filterCampaign: string | null;
  }[];
};

export type OverviewDashboardData = {
  currency: string;
  lowStockThreshold: number;
  range: ResolvedDateRange;
  asOfISO: string;
  utmSchemaReady: boolean;
  metrics: OverviewMetricsData | null;
  series: SalesBucket[];
  attention: AttentionCounts | null;
  recentOrders: RecentOrderSummary[] | null;
  bestSellers: BestSellerSummary[] | null;
  attribution: OverviewAttributionHighlight | null;
  errors: {
    metrics?: string;
    comparison?: string;
    attention?: string;
    recentOrders?: string;
    bestSellers?: string;
  };
};

export type AnalyticsDashboardData = {
  currency: string;
  range: ResolvedDateRange;
  channel: "all" | "online" | "whatsapp";
  asOfISO: string;
  utmSchemaReady: boolean;
  onlineSalesMinor: number;
  whatsappSalesMinor: number;
  attribution: AttributionOverviewSummary;
  topProducts: BestSellerSummary[];
};

export const ORDER_UTM_SELECT_COLUMNS =
  "utm_source, utm_medium, utm_campaign, utm_content, utm_term, utm_placement, ad_campaign_id, adset_id, ad_id, landing_path, referrer_host, utm_data, meta_context";

export const ORDER_LEGACY_SELECT_COLUMNS = "meta_context";

export function isMissingUtmColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("utm_") || msg.includes("ad_campaign_id") || msg.includes("landing_path");
}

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

type OverviewOrderRow = OrderRecordForMetrics & OrderForAttribution;

async function fetchWindowOrdersForMetrics(
  supabase: SupabaseClient,
  startUtcISO: string,
  endExclusiveUtcISO: string,
): Promise<{ data: OverviewOrderRow[]; error: string | null; utmSchemaReady: boolean }> {
  const baseCols = "id, order_number, status, channel, total_minor, currency, customer_name, created_at";
  const primary = await supabase
    .from("orders")
    .select(`${baseCols}, ${ORDER_UTM_SELECT_COLUMNS}`)
    .gte("created_at", startUtcISO)
    .lt("created_at", endExclusiveUtcISO)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (!primary.error) {
    return {
      data: (primary.data ?? []) as unknown as OverviewOrderRow[],
      error: null,
      utmSchemaReady: true,
    };
  }

  if (isMissingUtmColumnError(primary.error)) {
    const fallback = await supabase
      .from("orders")
      .select(`${baseCols}, ${ORDER_LEGACY_SELECT_COLUMNS}`)
      .gte("created_at", startUtcISO)
      .lt("created_at", endExclusiveUtcISO)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });

    if (!fallback.error) {
      return {
        data: (fallback.data ?? []) as unknown as OverviewOrderRow[],
        error: null,
        utmSchemaReady: false,
      };
    }
    return { data: [], error: fallback.error.message, utmSchemaReady: false };
  }

  return { data: [], error: primary.error.message, utmSchemaReady: true };
}

export async function getOverviewDashboardData(
  supabase: SupabaseClient,
  range: ResolvedDateRange,
): Promise<OverviewDashboardData> {
  const { currency, lowStockThreshold } = await getStoreCurrencyAndThreshold(supabase);
  const asOfISO = new Date().toISOString();

  const [currentOrdersOutcome, prevOrdersRes, attentionRes] = await Promise.allSettled([
    fetchWindowOrdersForMetrics(supabase, range.startUtcISO, range.endExclusiveUtcISO),
    supabase
      .from("orders")
      .select("id, order_number, status, channel, total_minor, currency, customer_name, created_at")
      .gte("created_at", range.prevStartUtcISO)
      .lt("created_at", range.prevEndExclusiveUtcISO),
    getAttentionCounts(supabase, lowStockThreshold),
  ]);

  const errors: OverviewDashboardData["errors"] = {};

  let attention: AttentionCounts | null = null;
  if (attentionRes.status === "fulfilled") {
    attention = attentionRes.value;
  } else {
    errors.attention = "Could not load backlog alerts.";
  }

  let currentOrders: OverviewOrderRow[] = [];
  let utmSchemaReady = true;
  let metrics: OverviewMetricsData | null = null;
  let series: SalesBucket[] = [];
  let recentOrders: RecentOrderSummary[] | null = null;
  let attribution: OverviewAttributionHighlight | null = null;

  if (currentOrdersOutcome.status === "fulfilled" && !currentOrdersOutcome.value.error) {
    currentOrders = currentOrdersOutcome.value.data;
    utmSchemaReady = currentOrdersOutcome.value.utmSchemaReady;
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

    recentOrders = currentOrders.slice(0, 5).map((row) => {
      const attr = extractOrderAttribution(row);
      return {
        id: row.id,
        orderNumber: row.order_number,
        customerName: row.customer_name || "Guest",
        totalMinor: row.total_minor,
        currency: row.currency || currency,
        status: row.status,
        channel: row.channel,
        createdAt: row.created_at,
        sourceLabel: attr.sourceLabel,
        utmCampaign: attr.utmCampaign,
      };
    });

    const attrSummary = aggregateAttribution(currentOrders);
    attribution = {
      utmTrackedOrders: attrSummary.utmTrackedOrders,
      totalOrders: attrSummary.totalOrders,
      utmCoveragePct: attrSummary.utmCoveragePct,
      utmTrackedSalesMinor: attrSummary.utmTrackedSalesMinor,
      utmSalesSharePct: attrSummary.utmSalesSharePct,
      metaNoUtmOrders: attrSummary.metaNoUtmOrders,
      topCampaigns: attrSummary.byDimension.campaign.slice(0, 5).map((c) => ({
        key: c.key,
        label: c.label,
        sourceLabel: c.secondaryLabel,
        totalOrders: c.totalOrders,
        confirmedOrders: c.confirmedOrders,
        confirmationRatePct: c.confirmationRatePct,
        netSalesMinor: c.netSalesMinor,
        filterCampaign: c.filterParam?.key === "campaign" ? c.filterParam.value : null,
      })),
    };
  } else {
    errors.metrics = "Could not load sales and order metrics.";
    errors.recentOrders = "Could not load recent orders.";
  }

  let bestSellers: BestSellerSummary[] | null = null;
  if (currentOrdersOutcome.status === "fulfilled" && !currentOrdersOutcome.value.error) {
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
    utmSchemaReady,
    metrics,
    series,
    attention,
    recentOrders,
    bestSellers,
    attribution,
    errors,
  };
}

export async function getAnalyticsDashboardData(
  supabase: SupabaseClient,
  range: ResolvedDateRange,
  channel: "all" | "online" | "whatsapp" = "all",
): Promise<AnalyticsDashboardData> {
  const { currency } = await getStoreCurrencyAndThreshold(supabase);
  const asOfISO = new Date().toISOString();
  const ordersOutcome = await fetchWindowOrdersForMetrics(
    supabase,
    range.startUtcISO,
    range.endExclusiveUtcISO,
  );
  if (ordersOutcome.error) {
    throw new Error(ordersOutcome.error);
  }

  const allOrders = ordersOutcome.data;
  const filteredOrders =
    channel === "all" ? allOrders : allOrders.filter((o) => o.channel === channel);

  const eligibleAll = allOrders.filter((o) => isNetSalesEligible(o.status));
  const onlineSalesMinor = eligibleAll
    .filter((o) => o.channel === "online")
    .reduce((sum, o) => sum + o.total_minor, 0);
  const whatsappSalesMinor = eligibleAll
    .filter((o) => o.channel === "whatsapp")
    .reduce((sum, o) => sum + o.total_minor, 0);

  const attribution = aggregateAttribution(filteredOrders);

  const eligibleIds = filteredOrders
    .filter((o) => isNetSalesEligible(o.status))
    .map((o) => o.id);

  let topProducts: BestSellerSummary[] = [];
  if (eligibleIds.length) {
    const { data: items } = await supabase
      .from("order_items")
      .select("order_id, product_id, product_name, quantity, line_total_minor")
      .in("order_id", eligibleIds);

    const productIds = [...new Set((items ?? []).map((i) => i.product_id))];
    const mediaMap = new Map<string, string>();
    if (productIds.length) {
      const { data: media } = await supabase
        .from("product_media")
        .select("product_id, storage_bucket, storage_path, external_url, is_primary, sort_order")
        .in("product_id", productIds)
        .eq("media_type", "image")
        .order("is_primary", { ascending: false })
        .order("sort_order", { ascending: true });

      for (const m of media ?? []) {
        if (!mediaMap.has(m.product_id)) {
          const url = resolveMediaUrl(m);
          if (url) mediaMap.set(m.product_id, url);
        }
      }
    }
    topProducts = aggregateBestSellers(items ?? [], new Set(eligibleIds), mediaMap, 20);
  }

  return {
    currency,
    range,
    channel,
    asOfISO,
    utmSchemaReady: ordersOutcome.utmSchemaReady,
    onlineSalesMinor,
    whatsappSalesMinor,
    attribution,
    topProducts,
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

  const buildOrdersQuery = (withUtm: boolean) => {
    const query = supabase
      .from("orders")
      .select("id, order_number, customer_name, total_minor, currency, status")
      .order("created_at", { ascending: false })
      .limit(5);

    if (numericOrder !== null && Number.isSafeInteger(numericOrder)) {
      return query.or(`order_number.eq.${numericOrder},customer_name.ilike.%${safe}%`);
    }
    if (withUtm) {
      return query.or(
        `customer_name.ilike.%${safe}%,customer_email.ilike.%${safe}%,customer_phone.ilike.%${safe}%,utm_campaign.ilike.%${safe}%,utm_content.ilike.%${safe}%,utm_source.ilike.%${safe}%`,
      );
    }
    return query.or(`customer_name.ilike.%${safe}%,customer_email.ilike.%${safe}%,customer_phone.ilike.%${safe}%`);
  };

  const [ordersResPrimary, productsRes, categoriesRes] = await Promise.all([
    buildOrdersQuery(true),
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

  let ordersRes = ordersResPrimary;
  if (ordersRes.error && isMissingUtmColumnError(ordersRes.error)) {
    ordersRes = await buildOrdersQuery(false);
  }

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
