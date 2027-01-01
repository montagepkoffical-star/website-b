import { NextRequest, NextResponse } from "next/server";
import {
  extractOrderAttribution,
  matchesAttributionFilter,
  type AttributionFilterKey,
  type AttributionQueryFilter,
  type OrderForAttribution,
} from "@/lib/admin/attribution";
import { requireAdminForApi } from "@/lib/admin/auth";
import { isMissingUtmColumnError, ORDER_UTM_SELECT_COLUMNS } from "@/lib/admin/queries";

const ATTRIBUTION_FILTERS: { key: AttributionFilterKey; column: string }[] = [
  { key: "source", column: "utm_source" },
  { key: "campaign", column: "utm_campaign" },
  { key: "content", column: "utm_content" },
  { key: "placement", column: "utm_placement" },
  { key: "term", column: "utm_term" },
  { key: "medium", column: "utm_medium" },
  { key: "landing", column: "landing_path" },
  { key: "campaignId", column: "ad_campaign_id" },
  { key: "adsetId", column: "adset_id" },
  { key: "adId", column: "ad_id" },
];
const SPECIAL_SOURCES = new Set(["__meta_no_utm__", "__direct__", "__meta_utm__"]);

function csvCell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const status = (sp.get("status") ?? "").trim();
  const channel = (sp.get("channel") ?? "").trim();
  const attributionFilter: AttributionQueryFilter = {};
  for (const { key } of ATTRIBUTION_FILTERS) {
    const value = (sp.get(key) ?? "").trim().slice(0, 200);
    if (value) attributionFilter[key] = value;
  }
  const source = attributionFilter.source ?? "";
  const q = (sp.get("q") ?? "").trim().slice(0, 80);

  const baseSelect =
    "id, order_number, created_at, channel, status, customer_name, customer_email, customer_phone, city, province, items_summary, currency, subtotal_minor, discount_minor, shipping_minor, total_minor";

  const buildQuery = (withUtmCols: boolean) => {
    let query = auth.supabase
      .from("orders")
      .select(withUtmCols ? `${baseSelect}, ${ORDER_UTM_SELECT_COLUMNS}` : `${baseSelect}, meta_context`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1000);

    if (["pending", "confirmed", "fulfilled", "cancelled"].includes(status)) {
      query = query.eq("status", status);
    }
    if (channel === "online" || channel === "whatsapp") {
      query = query.eq("channel", channel);
    }
    if (withUtmCols) {
      for (const { key, column } of ATTRIBUTION_FILTERS) {
        const value = attributionFilter[key];
        if (value && !(key === "source" && SPECIAL_SOURCES.has(value))) {
          query = query.eq(column, value);
        }
      }
    }
    if (q) {
      const safe = q.replace(/[\\%_]/g, (m) => `\\${m}`);
      const num = /^\d+$/.test(q.replace(/^#/, "")) ? Number(q.replace(/^#/, "")) : null;
      if (num !== null && Number.isSafeInteger(num)) {
        query = query.or(`order_number.eq.${num},customer_name.ilike.%${safe}%`);
      } else if (withUtmCols) {
        query = query.or(
          `customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%,city.ilike.%${safe}%,utm_campaign.ilike.%${safe}%,utm_content.ilike.%${safe}%,utm_source.ilike.%${safe}%`,
        );
      } else {
        query = query.or(`customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%,city.ilike.%${safe}%`);
      }
    }
    return query;
  };

  let utmSchemaReady = true;
  let res = await buildQuery(true);
  if (res.error && isMissingUtmColumnError(res.error)) {
    utmSchemaReady = false;
    res = await buildQuery(false);
  }
  if (res.error) {
    return NextResponse.json({ message: res.error.message }, { status: 503 });
  }

  type ExportOrderRow = OrderForAttribution & {
    order_number: number;
    created_at: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    city: string;
    province: string | null;
    items_summary: string;
    currency: string;
    subtotal_minor: number;
    discount_minor: number;
    shipping_minor: number;
  };

  let rows = (res.data ?? []) as unknown as ExportOrderRow[];
  if ((!utmSchemaReady || SPECIAL_SOURCES.has(source)) && Object.keys(attributionFilter).length) {
    rows = rows.filter((order) => matchesAttributionFilter(order, attributionFilter));
  }

  const headers = [
    "Order #",
    "Created At",
    "Channel",
    "Status",
    "Customer",
    "Phone",
    "Email",
    "City",
    "Province",
    "Items",
    "Currency",
    "Subtotal",
    "Discount",
    "Shipping",
    "Total",
    "Attribution Source",
    "UTM Source",
    "UTM Medium",
    "UTM Campaign",
    "UTM Term (Ad Set)",
    "UTM Content (Ad)",
    "UTM Placement",
    "Campaign ID",
    "Ad Set ID",
    "Ad ID",
    "Landing Path",
    "Referrer Host",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    const attr = extractOrderAttribution(row);
    lines.push(
      [
        `#${row.order_number}`,
        row.created_at,
        row.channel,
        row.status,
        row.customer_name,
        row.customer_phone,
        row.customer_email,
        row.city,
        row.province ?? "",
        row.items_summary,
        row.currency,
        (row.subtotal_minor / 100).toFixed(2),
        (row.discount_minor / 100).toFixed(2),
        ((row.shipping_minor ?? 0) / 100).toFixed(2),
        (row.total_minor / 100).toFixed(2),
        attr.sourceLabel,
        attr.utmSource ?? "",
        attr.utmMedium ?? "",
        attr.utmCampaign ?? "",
        attr.utmTerm ?? "",
        attr.utmContent ?? "",
        attr.utmPlacement ?? "",
        attr.adCampaignId ?? "",
        attr.adsetId ?? "",
        attr.adId ?? "",
        attr.landingPath ?? "",
        attr.referrerHost ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const csvBody = `\uFEFF${lines.join("\r\n")}`;
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="montagepk-orders-utm-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
