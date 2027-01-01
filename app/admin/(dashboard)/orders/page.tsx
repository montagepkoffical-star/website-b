import Link from "next/link";
import { Download, X } from "lucide-react";
import {
  extractOrderAttribution,
  formatPlacementDisplay,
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

function buildOrdersHref(params: {
  status?: string;
  q?: string;
  channel?: string;
  source?: string;
  campaign?: string;
  content?: string;
  placement?: string;
}) {
  const sp = new URLSearchParams();
  if (params.status && params.status !== "all") sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  if (params.channel && params.channel !== "all") sp.set("channel", params.channel);
  if (params.source) sp.set("source", params.source);
  if (params.campaign) sp.set("campaign", params.campaign);
  if (params.content) sp.set("content", params.content);
  if (params.placement) sp.set("placement", params.placement);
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
    source?: string;
    campaign?: string;
    content?: string;
    placement?: string;
  }>;
}) {
  const auth = await requireAdminForPage("/admin/orders");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const activeStatus = STATUS_TABS.some((t) => t.id === sp.status) ? sp.status! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const channel = sp.channel === "online" || sp.channel === "whatsapp" ? sp.channel : "all";
  const source = (sp.source ?? "").trim().slice(0, 120);
  const campaign = (sp.campaign ?? "").trim().slice(0, 160);
  const content = (sp.content ?? "").trim().slice(0, 160);
  const placement = (sp.placement ?? "").trim().slice(0, 120);

  const supabase = await createSupabaseServerClient();
  const baseCols =
    "id, order_number, customer_name, customer_phone, city, channel, status, total_minor, currency, items_summary, created_at";

  const runOrdersQuery = (withUtmCols: boolean) => {
    let query = supabase
      .from("orders")
      .select(withUtmCols ? `${baseCols}, ${ORDER_UTM_SELECT_COLUMNS}` : `${baseCols}, meta_context`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(120);

    if (activeStatus !== "all") {
      query = query.eq("status", activeStatus);
    }
    if (channel !== "all") {
      query = query.eq("channel", channel);
    }
    if (withUtmCols) {
      if (campaign) query = query.eq("utm_campaign", campaign);
      if (content) query = query.eq("utm_content", content);
      if (placement) query = query.eq("utm_placement", placement);
      if (source && source !== "__meta_no_utm__" && source !== "__direct__") {
        query = query.eq("utm_source", source);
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
  if (source === "__meta_no_utm__" || source === "__direct__") {
    const targetBucket = source === "__meta_no_utm__" ? "meta_no_utm" : "direct";
    orders = orders.filter((o) => extractOrderAttribution(o).sourceBucket === targetBucket);
  } else if (!utmSchemaReady && (campaign || content || placement || source)) {
    orders = orders.filter((o) => {
      const attr = extractOrderAttribution(o);
      if (campaign && attr.utmCampaign !== campaign) return false;
      if (content && attr.utmContent !== content) return false;
      if (placement && attr.utmPlacement !== placement) return false;
      if (source && attr.utmSource !== source) return false;
      return true;
    });
  }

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
  if (source) exportParams.set("source", source);
  if (campaign) exportParams.set("campaign", campaign);
  if (content) exportParams.set("content", content);
  if (placement) exportParams.set("placement", placement);
  if (q) exportParams.set("q", q);
  const exportHref = `/api/admin/orders/export${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  const hasAttributionChips = Boolean(source || campaign || content || placement || channel !== "all");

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
                  source,
                  campaign,
                  content,
                  placement,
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
            {content && <input type="hidden" name="content" value={content} />}
            {placement && <input type="hidden" name="placement" value={placement} />}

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
              <option value="__meta_no_utm__">Meta (no UTM)</option>
              <option value="__direct__">Direct / Organic</option>
            </select>

            {distinctCampaigns.length > 0 && (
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
                href={buildOrdersHref({ status: activeStatus, q, source, campaign, content, placement })}
                className="admin-filter-chip"
              >
                Channel: {channel === "whatsapp" ? "WhatsApp" : "Website"}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
            {source && (
              <Link
                href={buildOrdersHref({ status: activeStatus, q, channel, campaign, content, placement })}
                className="admin-filter-chip"
              >
                Source: {source === "__meta_no_utm__" ? "Meta (no UTM)" : source === "__direct__" ? "Direct / Organic" : source}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
            {campaign && (
              <Link
                href={buildOrdersHref({ status: activeStatus, q, channel, source, content, placement })}
                className="admin-filter-chip"
              >
                Campaign: {campaign}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
            {content && (
              <Link
                href={buildOrdersHref({ status: activeStatus, q, channel, source, campaign, placement })}
                className="admin-filter-chip"
              >
                Creative: {content}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
            {placement && (
              <Link
                href={buildOrdersHref({ status: activeStatus, q, channel, source, campaign, content })}
                className="admin-filter-chip"
              >
                Placement: {formatPlacementDisplay(placement)}
                <X size={12} aria-hidden="true" />
              </Link>
            )}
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
