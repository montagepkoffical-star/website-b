import Link from "next/link";
import { Download, X } from "lucide-react";
import {
  extractOrderAttribution,
  formatPlacementDisplay,
  matchesAttributionFilter,
  type AttributionFilterKey,
  type AttributionQueryFilter,
  type OrderForAttribution,
} from "@/lib/admin/attribution";
import { requireAdminForPage } from "@/lib/admin/auth";
import {
  formatAdminDateTime,
  formatAdminMoney,
  getPaymentStatusMeta,
} from "@/lib/admin/metrics";
import { isMissingUtmColumnError, ORDER_UTM_SELECT_COLUMNS } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import StatusBadge from "../../_components/StatusBadge";
import OrderInlineStatusControl from "./OrderInlineStatusControl";

const STATUS_TABS = [
  { id: "all", label: "All orders" },
  { id: "pending", label: "Pending confirmation" },
  { id: "confirmed", label: "Approved (To dispatch)" },
  { id: "fulfilled", label: "Fulfilled" },
  { id: "cancelled", label: "Rejected / Cancelled" },
];

type OrderListRow = OrderForAttribution & {
  order_number: number;
  customer_name: string;
  customer_phone: string;
  city: string;
  currency: string;
  items_summary: string;
  created_at: string;
};

const ATTRIBUTION_FILTERS: { key: AttributionFilterKey; label: string; column: string }[] = [
  { key: "source", label: "Source", column: "utm_source" },
  { key: "campaign", label: "Campaign", column: "utm_campaign" },
  { key: "content", label: "Creative", column: "utm_content" },
  { key: "placement", label: "Placement", column: "utm_placement" },
  { key: "term", label: "Ad Set", column: "utm_term" },
  { key: "medium", label: "Medium", column: "utm_medium" },
  { key: "landing", label: "Landing Page", column: "landing_path" },
  { key: "campaignId", label: "Campaign ID", column: "ad_campaign_id" },
  { key: "adsetId", label: "Ad Set ID", column: "adset_id" },
  { key: "adId", label: "Ad ID", column: "ad_id" },
];

const SPECIAL_SOURCES = new Set(["__meta_no_utm__", "__direct__", "__meta_utm__"]);

function buildOrdersHref(params: {
  status?: string;
  q?: string;
  channel?: string;
} & AttributionQueryFilter) {
  const sp = new URLSearchParams();
  if (params.status && params.status !== "all") sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  if (params.channel && params.channel !== "all") sp.set("channel", params.channel);
  for (const { key } of ATTRIBUTION_FILTERS) {
    if (params[key]) sp.set(key, params[key]);
  }
  const qs = sp.toString();
  return qs ? `/admin/orders?${qs}` : "/admin/orders";
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    channel?: string;
  } & AttributionQueryFilter>;
}) {
  const auth = await requireAdminForPage("/admin/orders");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const activeStatus = STATUS_TABS.some((t) => t.id === sp.status) ? sp.status! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const channel = sp.channel === "online" || sp.channel === "whatsapp" ? sp.channel : "all";
  const attributionFilter: AttributionQueryFilter = {};
  for (const { key } of ATTRIBUTION_FILTERS) {
    const value = (sp[key] ?? "").trim().slice(0, 200);
    if (value) attributionFilter[key] = value;
  }
  const { source = "", campaign = "" } = attributionFilter;

  const supabase = await createSupabaseServerClient();
  const baseCols =
    "id, order_number, customer_name, customer_phone, city, channel, status, total_minor, currency, items_summary, created_at";

  const runOrdersQuery = (withUtmCols: boolean) => {
    let query = supabase
      .from("orders")
      .select(withUtmCols ? `${baseCols}, ${ORDER_UTM_SELECT_COLUMNS}` : `${baseCols}, meta_context`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(!withUtmCols || SPECIAL_SOURCES.has(source) ? 1000 : 120);

    if (activeStatus !== "all") {
      query = query.eq("status", activeStatus);
    }
    if (channel !== "all") {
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
          `customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%,city.ilike.%${safe}%,utm_campaign.ilike.%${safe}%,utm_content.ilike.%${safe}%,utm_source.ilike.%${safe}%,utm_term.ilike.%${safe}%`,
        );
      } else {
        query = query.or(`customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%,city.ilike.%${safe}%`);
      }
    }
    return query;
  };

  let utmSchemaReady = true;
  let ordersRes = await runOrdersQuery(true);
  if (ordersRes.error && isMissingUtmColumnError(ordersRes.error)) {
    utmSchemaReady = false;
    ordersRes = await runOrdersQuery(false);
  }

  let orders = (ordersRes.data ?? []) as unknown as OrderListRow[];
  if ((!utmSchemaReady || SPECIAL_SOURCES.has(source)) && Object.keys(attributionFilter).length) {
    orders = orders.filter((order) => matchesAttributionFilter(order, attributionFilter));
  }
  orders = orders.slice(0, 120);

  // Gather recent campaign & source options for dropdown filters
  let distinctSources: string[] = [];
  let distinctCampaigns: string[] = [];
  if (utmSchemaReady) {
    const { data: facetRows } = await supabase
      .from("orders")
      .select("utm_source, utm_campaign")
      .order("created_at", { ascending: false })
      .limit(300);
    const srcSet = new Set<string>();
    const campSet = new Set<string>();
    for (const r of facetRows ?? []) {
      if (r.utm_source) srcSet.add(r.utm_source);
      if (r.utm_campaign) campSet.add(r.utm_campaign);
    }
    distinctSources = [...srcSet].sort((a, b) => a.localeCompare(b));
    distinctCampaigns = [...campSet].sort((a, b) => a.localeCompare(b));
  }

  const exportParams = new URLSearchParams();
  if (activeStatus !== "all") exportParams.set("status", activeStatus);
  if (channel !== "all") exportParams.set("channel", channel);
  for (const { key } of ATTRIBUTION_FILTERS) {
    if (attributionFilter[key]) exportParams.set(key, attributionFilter[key]);
  }
  if (q) exportParams.set("q", q);
  const exportHref = `/api/admin/orders/export${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  const hasAttributionChips = Boolean(Object.keys(attributionFilter).length || channel !== "all");

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Orders</h1>
          <p className="admin-page-subtitle">
            Website and WhatsApp orders with UTM attribution ({orders.length} shown).
          </p>
        </div>

        <Link href={exportHref} className="admin-btn-secondary">
          <Download size={15} aria-hidden="true" />
          Export CSV
        </Link>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-filter-row">
          <nav className="admin-tabs" aria-label="Order status filters">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.id}
                href={buildOrdersHref({
                  status: tab.id,
                  q,
                  channel,
                  ...attributionFilter,
                })}
                className="admin-tab"
                aria-current={activeStatus === tab.id ? "page" : undefined}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <form method="get" action="/admin/orders" className="admin-filter-controls">
            {activeStatus !== "all" && <input type="hidden" name="status" value={activeStatus} />}
            {ATTRIBUTION_FILTERS.filter(({ key }) => key !== "source" && key !== "campaign")
              .map(({ key }) => attributionFilter[key] && (
                <input key={key} type="hidden" name={key} value={attributionFilter[key]} />
              ))}

            <select
              name="channel"
              defaultValue={channel}
              aria-label="Filter by channel"
              className="admin-filter-select"
            >
              <option value="all">All channels</option>
              <option value="online">Website</option>
              <option value="whatsapp">WhatsApp</option>
            </select>

            <select
              name="source"
              defaultValue={source}
              aria-label="Filter by UTM source"
              className="admin-filter-select"
            >
              <option value="">All sources</option>
              {distinctSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              {source && !SPECIAL_SOURCES.has(source) && !distinctSources.includes(source) && (
                <option value={source}>{source}</option>
              )}
              <option value="__meta_no_utm__">Meta (no UTM)</option>
              <option value="__meta_utm__">Meta (tagged)</option>
              <option value="__direct__">Direct / Organic</option>
            </select>

            {(distinctCampaigns.length > 0 || campaign) && (
              <select
                name="campaign"
                defaultValue={campaign}
                aria-label="Filter by UTM campaign"
                className="admin-filter-select"
                style={{ maxWidth: 200 }}
              >
                <option value="">All campaigns</option>
                {distinctCampaigns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                {campaign && !distinctCampaigns.includes(campaign) && (
                  <option value={campaign}>{campaign}</option>
                )}
              </select>
            )}

            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search #, customer, campaign…"
              aria-label="Filter orders"
              style={{
                minHeight: 36,
                padding: "0 12px",
                borderRadius: "var(--admin-radius-md)",
                border: "1px solid var(--admin-input-outline)",
                fontSize: 13,
              }}
            />
            <button type="submit" className="admin-btn-secondary" style={{ minHeight: 36 }}>
              Apply
            </button>
          </form>
        </div>

        {hasAttributionChips && (
          <div className="admin-active-filters" aria-label="Active filters">
            <span style={{ fontSize: 12, color: "var(--admin-muted-fg)" }}>Active filters:</span>
            {channel !== "all" && (
              <Link
                href={buildOrdersHref({ status: activeStatus, q, ...attributionFilter })}
                className="admin-filter-chip"
              >
                Channel: {channel === "whatsapp" ? "WhatsApp" : "Website"}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
            {ATTRIBUTION_FILTERS.map(({ key, label }) => {
              const value = attributionFilter[key];
              if (!value) return null;
              const remaining = { ...attributionFilter };
              delete remaining[key];
              const display = key === "placement" ? formatPlacementDisplay(value)
                : value === "__meta_no_utm__" ? "Meta (no UTM)"
                : value === "__meta_utm__" ? "Meta (tagged)"
                : value === "__direct__" ? "Direct / Organic" : value;
              return (
                <Link key={key} href={buildOrdersHref({ status: activeStatus, q, channel, ...remaining })}
                  className="admin-filter-chip">
                  {label}: {display}
                  <X size={12} aria-hidden="true" />
                </Link>
              );
            })}
            <Link
              href={buildOrdersHref({ status: activeStatus, q })}
              className="admin-link-more"
              style={{ fontSize: 12 }}
            >
              Clear all
            </Link>
          </div>
        )}

        <div className="admin-orders-legend" aria-label="Order status guide">
          <span className="admin-pill admin-pill-warning">Pending = Call customer to confirm</span>
          <span className="admin-pill admin-pill-info">Approved = Confirmed &amp; Meta Purchase sent</span>
          <span className="admin-pill admin-pill-success">Fulfilled = Delivered &amp; COD collected</span>
          <span className="admin-pill admin-pill-danger">Rejected = Cancelled / Declined</span>
        </div>

        {ordersRes.error ? (
          <div className="admin-alert admin-alert-danger" role="alert">
            Could not load orders: {ordersRes.error.message}
          </div>
        ) : !orders.length ? (
          <div className="admin-empty-state">
            <strong>No matching orders</strong>
            <p style={{ margin: 0 }}>Try changing the status tab, attribution filters, or search term.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Channel &amp; Attribution</th>
                  <th className="admin-num">Amount</th>
                  <th>Payment</th>
                  <th>Status &amp; confirmation</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const attr = extractOrderAttribution(order);
                  const sourcePillTone =
                    attr.sourceBucket === "meta_utm"
                      ? "admin-pill-info"
                      : attr.sourceBucket === "other_utm"
                        ? "admin-pill-success"
                        : attr.sourceBucket === "meta_no_utm"
                          ? "admin-pill-warning"
                          : "admin-pill-neutral";

                  return (
                    <tr key={order.id}>
                      <td>
                        <Link href={`/admin/orders/${order.id}`} className="admin-order-link admin-tabular">
                          #{order.order_number}
                        </Link>
                      </td>
                      <td style={{ whiteSpace: "nowrap", color: "var(--admin-muted-fg)" }}>
                        {formatAdminDateTime(order.created_at)}
                      </td>
                      <td>
                        <div>{order.customer_name}</div>
                        <small style={{ color: "var(--admin-muted-fg)" }}>
                          {order.customer_phone} · {order.city}
                        </small>
                      </td>
                      <td>
                        <div className="admin-utm-cell">
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            <span className="admin-pill admin-pill-neutral">
                              {order.channel === "whatsapp" ? "WhatsApp" : "Website"}
                            </span>
                            <span className={`admin-pill ${sourcePillTone}`}>{attr.sourceLabel}</span>
                          </div>
                          {(attr.utmCampaign || attr.utmContent || attr.utmPlacement) && (
                            <div className="admin-utm-sub">
                              {attr.utmCampaign && (
                                <Link
                                  href={buildOrdersHref({ status: activeStatus, campaign: attr.utmCampaign })}
                                  className="admin-utm-link"
                                  title={`Filter by campaign: ${attr.utmCampaign}`}
                                >
                                  {attr.utmCampaign}
                                </Link>
                              )}
                              {attr.utmContent && (
                                <span>
                                  {attr.utmCampaign ? "·" : ""} {attr.utmContent}
                                </span>
                              )}
                              {attr.utmPlacement && (
                                <span>· {formatPlacementDisplay(attr.utmPlacement)}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                        {formatAdminMoney(order.total_minor, order.currency)}
                      </td>
                      <td>
                        <StatusBadge meta={getPaymentStatusMeta(order.status)} />
                      </td>
                      <td>
                        <OrderInlineStatusControl
                          orderId={order.id}
                          orderNumber={order.order_number}
                          currentStatus={order.status}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
