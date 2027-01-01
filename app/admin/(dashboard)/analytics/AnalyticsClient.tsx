"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowDownUp,
  Check,
  CircleAlert,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  Package,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { AttributionDimension, AttributionRow } from "@/lib/admin/attribution";
import { formatAdminMoney, type DatePreset } from "@/lib/admin/metrics";
import type { AnalyticsDashboardData } from "@/lib/admin/queries";
import { extractUtmTouchFromSearch, formatUtmPlacement } from "@/lib/meta/utm";
import DateRangePicker from "../../_components/DateRangePicker";

const DIMENSIONS: { id: AttributionDimension; label: string; noun: string }[] = [
  { id: "campaign", label: "Campaigns", noun: "Campaign" },
  { id: "creative", label: "Creatives / Ads", noun: "Creative / Ad" },
  { id: "adset", label: "Ad Sets", noun: "Ad Set / Audience" },
  { id: "placement", label: "Placements", noun: "Placement" },
  { id: "source", label: "Sources", noun: "Source" },
  { id: "medium", label: "Mediums", noun: "Medium" },
  { id: "landing", label: "Landing Pages", noun: "Landing Page" },
];

const RECOMMENDED_META_UTM_TEMPLATE =
  "utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_id={{campaign.id}}&utm_term={{adset.name}}&utm_content={{ad.name}}&utm_placement={{placement}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}";

type SortField = "netSalesMinor" | "totalOrders" | "confirmationRatePct" | "cancellationRatePct" | "aovMinor";

function confirmationTone(pct: number): string {
  if (pct >= 65) return "admin-pill-success";
  if (pct >= 40) return "admin-pill-warning";
  return "admin-pill-danger";
}

function rowOrdersHref(row: AttributionRow, channel: "all" | "online" | "whatsapp"): string | null {
  if (!row.filterParam) return null;
  const params = new URLSearchParams();
  params.set(row.filterParam.key, row.filterParam.value);
  if (channel !== "all") params.set("channel", channel);
  return `/admin/orders?${params.toString()}`;
}

export default function AnalyticsClient({
  initialData,
}: {
  initialData: AnalyticsDashboardData;
}) {
  const [data, setData] = useState<AnalyticsDashboardData>(initialData);
  const [dimension, setDimension] = useState<AttributionDimension>("campaign");
  const [sortField, setSortField] = useState<SortField>("netSalesMinor");
  const [sortAsc, setSortAsc] = useState(false);
  const [tableFilter, setTableFilter] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [showUtmTools, setShowUtmTools] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [testUrlInput, setTestUrlInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  async function loadAnalytics(next: {
    preset: DatePreset;
    from?: string;
    to?: string;
    channel: "all" | "online" | "whatsapp";
  }) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRefreshing(true);
    setFetchError("");

    const params = new URLSearchParams({ preset: next.preset });
    if (next.preset === "custom" && next.from && next.to) {
      params.set("from", next.from);
      params.set("to", next.to);
    }
    if (next.channel !== "all") {
      params.set("channel", next.channel);
    }

    if (typeof window !== "undefined") {
      window.history.replaceState(window.history.state, "", `/admin/analytics?${params.toString()}`);
    }

    try {
      const response = await fetch(`/api/admin/analytics?${params.toString()}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.message || "Could not refresh analytics.");
      if (!controller.signal.aborted) {
        setData(body as AnalyticsDashboardData);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setFetchError(err instanceof Error ? err.message : "Could not refresh analytics.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setRefreshing(false);
      }
    }
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  }

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_META_UTM_TEMPLATE);
      setCopiedTemplate(true);
      window.setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      setCopiedTemplate(false);
    }
  }

  const activeDimMeta = DIMENSIONS.find((d) => d.id === dimension) ?? DIMENSIONS[0];

  const visibleRows = useMemo(() => {
    const rawRows = data.attribution.byDimension[dimension] ?? [];
    const needle = tableFilter.trim().toLowerCase();
    const filtered = needle
      ? rawRows.filter(
          (r) =>
            r.label.toLowerCase().includes(needle) ||
            (r.secondaryLabel ?? "").toLowerCase().includes(needle) ||
            (r.metaId ?? "").toLowerCase().includes(needle),
        )
      : rawRows;

    return [...filtered].sort((a, b) => {
      const av = a[sortField] ?? -1;
      const bv = b[sortField] ?? -1;
      const diff = av - bv;
      return sortAsc ? diff : -diff;
    });
  }, [data.attribution.byDimension, dimension, tableFilter, sortField, sortAsc]);

  const parsedTestUrl = useMemo(() => {
    const raw = testUrlInput.trim();
    if (!raw) return null;
    try {
      const url = raw.startsWith("http") ? new URL(raw) : new URL(raw.startsWith("?") ? `https://montagepk.com/${raw}` : `https://montagepk.com/?${raw}`);
      return extractUtmTouchFromSearch(url.searchParams, {
        pathname: url.pathname,
        captureDirectLanding: true,
      });
    } catch {
      return undefined;
    }
  }, [testUrlInput]);

  const { attribution } = data;

  return (
    <>
      <div className="admin-page-head">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h1 className="admin-page-title">Analytics &amp; Attribution</h1>
            {refreshing && <LoaderCircle size={18} className="admin-spin" aria-label="Refreshing analytics" />}
          </div>
          <p className="admin-page-subtitle">
            Sales, COD confirmation rates, and Meta Ads UTM performance for {data.range.label}.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <Link href="/admin/analytics/meta-events" className="admin-btn-secondary">Meta Event Health <Activity size={15} /></Link>
          <button
            type="button"
            className="admin-btn-secondary"
            aria-expanded={showUtmTools}
            onClick={() => setShowUtmTools((v) => !v)}
          >
            <Link2 size={15} aria-hidden="true" />
            {showUtmTools ? "Hide UTM setup" : "Meta UTM setup"}
          </button>

          <DateRangePicker
            preset={data.range.preset}
            label={data.range.label}
            startDate={data.range.startDate}
            endDate={data.range.endDate}
            disabled={refreshing}
            onSelect={(next) =>
              void loadAnalytics({
                ...next,
                channel: data.channel,
              })
            }
          />
        </div>
      </div>

      {!data.utmSchemaReady && (
        <div className="admin-alert admin-alert-warning" role="status">
          <CircleAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Dedicated UTM database columns are pending migration (<code>20270101010000_utm_attribution.sql</code>).
            Analytics is currently reading fallback UTM snapshots from <code>meta_context</code>. Apply the migration in Supabase for permanent indexed storage.
          </span>
        </div>
      )}

      {fetchError && (
        <div className="admin-alert admin-alert-danger" role="alert">
          <CircleAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ flex: 1 }}>{fetchError}</span>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() =>
              void loadAnalytics({
                preset: data.range.preset,
                from: data.range.startDate,
                to: data.range.endDate,
                channel: data.channel,
              })
            }
          >
            <RefreshCw size={14} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {showUtmTools && (
        <section className="admin-card" aria-label="Meta Ads UTM setup and link tester">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title">Meta Ads UTM Parameter Template</h2>
              <p className="admin-page-subtitle">
                Paste into Meta Ads Manager → Ad level → Tracking → URL Parameters so every campaign, ad set, creative, and placement is captured automatically.
              </p>
            </div>
            <button type="button" className="admin-btn-secondary" onClick={() => void copyTemplate()}>
              {copiedTemplate ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copiedTemplate ? "Copied!" : "Copy template"}
            </button>
          </div>

          <div className="admin-code-box">{RECOMMENDED_META_UTM_TEMPLATE}</div>

          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-muted-fg)" }} htmlFor="utm-url-tester">
              Preview / verify an ad destination URL or query string:
            </label>
            <input
              id="utm-url-tester"
              type="text"
              value={testUrlInput}
              onChange={(e) => setTestUrlInput(e.target.value)}
              placeholder="https://montagepk.com/products/car-interior-cleaning-wipes-80-pack?utm_source=meta&utm_campaign=..."
              style={{
                minHeight: 38,
                padding: "0 12px",
                borderRadius: "var(--admin-radius-md)",
                border: "1px solid var(--admin-input-outline)",
                fontSize: 13,
              }}
            />
            {testUrlInput.trim() && (
              <div className="admin-journey-box">
                {parsedTestUrl === undefined ? (
                  <span style={{ color: "var(--admin-status-danger-fg)" }}>Could not parse URL. Check formatting.</span>
                ) : !parsedTestUrl ? (
                  <span style={{ color: "var(--admin-muted-fg)" }}>No UTM or Meta tracking tags detected in this URL.</span>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {parsedTestUrl.utmSource && <span className="admin-pill admin-pill-info">Source: {parsedTestUrl.utmSource}</span>}
                    {parsedTestUrl.utmMedium && <span className="admin-pill admin-pill-neutral">Medium: {parsedTestUrl.utmMedium}</span>}
                    {parsedTestUrl.utmCampaign && <span className="admin-pill admin-pill-success">Campaign: {parsedTestUrl.utmCampaign}</span>}
                    {parsedTestUrl.utmTerm && <span className="admin-pill admin-pill-neutral">Ad Set: {parsedTestUrl.utmTerm}</span>}
                    {parsedTestUrl.utmContent && <span className="admin-pill admin-pill-neutral">Creative: {parsedTestUrl.utmContent}</span>}
                    {parsedTestUrl.utmPlacement && (
                      <span className="admin-pill admin-pill-neutral">
                        Placement: {formatUtmPlacement(parsedTestUrl.utmPlacement)}
                      </span>
                    )}
                    {parsedTestUrl.adCampaignId && <span className="admin-pill admin-pill-neutral">Camp ID: {parsedTestUrl.adCampaignId}</span>}
                    {parsedTestUrl.adsetId && <span className="admin-pill admin-pill-neutral">AdSet ID: {parsedTestUrl.adsetId}</span>}
                    {parsedTestUrl.adId && <span className="admin-pill admin-pill-neutral">Ad ID: {parsedTestUrl.adId}</span>}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Channel scope + Summary KPIs */}
      <div className="admin-analytics-toolbar">
        <div className="admin-tabs" role="group" aria-label="Filter analytics by order channel">
          {(
            [
              { id: "all", label: "All channels" },
              { id: "online", label: "Website checkout" },
              { id: "whatsapp", label: "WhatsApp orders" },
            ] as const
          ).map((ch) => (
            <button
              key={ch.id}
              type="button"
              className="admin-tab"
              aria-current={data.channel === ch.id ? "page" : undefined}
              disabled={refreshing}
              onClick={() =>
                void loadAnalytics({
                  preset: data.range.preset,
                  from: data.range.startDate,
                  to: data.range.endDate,
                  channel: ch.id,
                })
              }
            >
              {ch.label}
            </button>
          ))}
        </div>

        <Link
          href={`/api/admin/orders/export${data.channel !== "all" ? `?channel=${data.channel}` : ""}`}
          className="admin-btn-secondary"
        >
          Export Orders + UTMs (CSV)
        </Link>
      </div>

      <div className="admin-kpi-grid">
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Net sales (Confirmed + Fulfilled)</span>
          <div className="admin-kpi-value admin-tabular">{formatAdminMoney(attribution.netSalesMinor, data.currency)}</div>
          <div className="admin-kpi-foot">
            <span className="admin-pill admin-pill-neutral admin-tabular">
              Web: {formatAdminMoney(data.onlineSalesMinor, data.currency)}
            </span>
            <span className="admin-pill admin-pill-neutral admin-tabular">
              WA: {formatAdminMoney(data.whatsappSalesMinor, data.currency)}
            </span>
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-label">UTM-attributed revenue</span>
          <div className="admin-kpi-value admin-tabular">
            {formatAdminMoney(attribution.utmTrackedSalesMinor, data.currency)}
          </div>
          <div className="admin-kpi-foot">
            <span className="admin-pill admin-pill-info admin-tabular">
              {attribution.utmSalesSharePct}% of net sales
            </span>
            <span className="admin-pill admin-pill-neutral admin-tabular">
              {attribution.utmTrackedOrders}/{attribution.totalOrders} orders ({attribution.utmCoveragePct}%)
            </span>
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-label">COD confirmation quality</span>
          <div className="admin-kpi-value admin-tabular">{attribution.overallConfirmationRatePct}%</div>
          <div className="admin-kpi-foot">
            <span className="admin-pill admin-pill-success admin-tabular">
              {attribution.confirmedOrders} confirmed
            </span>
            <span className="admin-pill admin-pill-warning admin-tabular">
              {attribution.pendingOrders} pending
            </span>
            <span className="admin-pill admin-pill-danger admin-tabular">
              {attribution.cancelledOrders} cancelled
            </span>
          </div>
        </article>

        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Top performing campaign</span>
          {attribution.topCampaign ? (
            <>
              <div
                className="admin-kpi-value"
                style={{ fontSize: 18, lineHeight: "24px", overflowWrap: "anywhere" }}
                title={attribution.topCampaign.label}
              >
                {attribution.topCampaign.label}
              </div>
              <div className="admin-kpi-foot">
                <span className="admin-pill admin-pill-success admin-tabular">
                  {formatAdminMoney(attribution.topCampaign.netSalesMinor, data.currency)}
                </span>
                <span className="admin-pill admin-pill-neutral admin-tabular">
                  {attribution.topCampaign.confirmationRatePct}% confirm
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="admin-kpi-value" style={{ fontSize: 18, color: "var(--admin-muted-fg)" }}>
                No tagged campaigns yet
              </div>
              <div className="admin-kpi-foot">
                <span className="admin-pill admin-pill-neutral">
                  {attribution.metaNoUtmOrders} Meta orders missing UTMs
                </span>
              </div>
            </>
          )}
        </article>
      </div>

      {/* Attribution Breakdown Table */}
      <section className="admin-card">
        <div className="admin-card-head" style={{ flexWrap: "wrap" }}>
          <div>
            <h2 className="admin-card-title">UTM Attribution Breakdown ({data.range.label})</h2>
            <p className="admin-page-subtitle">
              Compare ROAS-ready revenue, order volume, and COD confirmation vs cancellation rate across campaigns, creatives, ad sets, and placements.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SlidersHorizontal size={14} aria-hidden="true" style={{ color: "var(--admin-muted-fg)" }} />
            <input
              type="search"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder={`Filter ${activeDimMeta.label.toLowerCase()}…`}
              aria-label={`Filter ${activeDimMeta.label.toLowerCase()}`}
              style={{
                minHeight: 34,
                padding: "0 10px",
                borderRadius: "var(--admin-radius-md)",
                border: "1px solid var(--admin-input-outline)",
                fontSize: 13,
              }}
            />
          </div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Attribution breakdown dimension" style={{ marginBottom: 14 }}>
          {DIMENSIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={dimension === d.id}
              aria-current={dimension === d.id ? "page" : undefined}
              className="admin-tab"
              onClick={() => setDimension(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>

        {!visibleRows.length ? (
          <div className="admin-empty-state">
            <strong>No orders match this attribution view</strong>
            <p style={{ margin: 0 }}>
              {tableFilter ? "Try clearing the filter input." : "Orders placed in this date range will appear here."}
            </p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{activeDimMeta.noun}</th>
                  <th className="admin-num">
                    <button type="button" className="admin-sort-btn" onClick={() => toggleSort("totalOrders")}>
                      Orders <ArrowDownUp size={12} aria-hidden="true" />
                    </button>
                  </th>
                  <th>Channel split</th>
                  <th className="admin-num">
                    <button type="button" className="admin-sort-btn" onClick={() => toggleSort("confirmationRatePct")}>
                      Confirm % <ArrowDownUp size={12} aria-hidden="true" />
                    </button>
                  </th>
                  <th className="admin-num">
                    <button type="button" className="admin-sort-btn" onClick={() => toggleSort("cancellationRatePct")}>
                      Cancel % <ArrowDownUp size={12} aria-hidden="true" />
                    </button>
                  </th>
                  <th className="admin-num">
                    <button type="button" className="admin-sort-btn" onClick={() => toggleSort("aovMinor")}>
                      AOV <ArrowDownUp size={12} aria-hidden="true" />
                    </button>
                  </th>
                  <th className="admin-num">
                    <button type="button" className="admin-sort-btn" onClick={() => toggleSort("netSalesMinor")}>
                      Net sales <ArrowDownUp size={12} aria-hidden="true" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const ordersHref = rowOrdersHref(row, data.channel);
                  return (
                    <tr key={row.key}>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            {ordersHref ? (
                              <Link href={ordersHref} className="admin-order-link" title="View orders for this tag">
                                {row.label}
                              </Link>
                            ) : (
                              <span style={{ fontWeight: row.isTagged ? 600 : 500, color: row.isTagged ? "var(--admin-fg)" : "var(--admin-muted-fg)" }}>
                                {row.label}
                              </span>
                            )}
                            {ordersHref && (
                              <Link
                                href={ordersHref}
                                aria-label={`Open orders filtered by ${row.label}`}
                                style={{ color: "var(--admin-muted-fg)", display: "inline-flex" }}
                              >
                                <ExternalLink size={12} aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                          {(row.secondaryLabel || row.metaId) && (
                            <small style={{ color: "var(--admin-muted-fg)", fontSize: 12 }}>
                              {[row.secondaryLabel, row.metaId].filter(Boolean).join(" · ")}
                            </small>
                          )}
                        </div>
                      </td>
                      <td className="admin-num admin-tabular">
                        <div style={{ fontWeight: 600 }}>{row.totalOrders}</div>
                        <small style={{ color: "var(--admin-muted-fg)", fontSize: 11 }}>
                          {row.confirmedOrders} ok · {row.pendingOrders} pend · {row.cancelledOrders} rej
                        </small>
                      </td>
                      <td className="admin-tabular" style={{ fontSize: 12, color: "var(--admin-muted-fg)", whiteSpace: "nowrap" }}>
                        Web {row.onlineOrders} · WA {row.whatsappOrders}
                      </td>
                      <td className="admin-num admin-tabular">
                        <span className={`admin-pill ${confirmationTone(row.confirmationRatePct)}`}>
                          {row.confirmationRatePct}%
                        </span>
                      </td>
                      <td className="admin-num admin-tabular" style={{ color: row.cancellationRatePct >= 40 ? "var(--admin-status-danger-fg)" : "var(--admin-muted-fg)" }}>
                        {row.cancellationRatePct}%
                      </td>
                      <td className="admin-num admin-tabular">
                        {row.aovMinor !== null ? formatAdminMoney(row.aovMinor, data.currency) : "—"}
                      </td>
                      <td className="admin-num admin-tabular" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                        {formatAdminMoney(row.netSalesMinor, data.currency)}
                        <span className="admin-share-bar" title={`${row.revenueSharePct}% of net sales`}>
                          <span
                            className="admin-share-bar-fill"
                            style={{ width: `${Math.max(row.netSalesMinor > 0 ? 4 : 0, row.revenueSharePct)}%` }}
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Best-selling products */}
      <section className="admin-card">
        <div className="admin-card-head">
          <h2 className="admin-card-title">Best-selling products ({data.range.label})</h2>
        </div>

        {!data.topProducts.length ? (
          <div className="admin-empty-state">
            <strong>No confirmed product sales in this period</strong>
            <p style={{ margin: 0 }}>Confirm pending orders to include their line items here.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="admin-num">Units sold</th>
                  <th className="admin-num">Net sales</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.map((p) => (
                  <tr key={p.productId}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div className="admin-product-thumb" style={{ width: 40, height: 40 }}>
                          {p.imageUrl ? (
                            <Image src={p.imageUrl} alt={p.name} fill sizes="40px" />
                          ) : (
                            <Package size={16} aria-hidden="true" />
                          )}
                        </div>
                        <span>{p.name}</span>
                      </div>
                    </td>
                    <td className="admin-num admin-tabular">{p.unitsSold}</td>
                    <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                      {formatAdminMoney(p.netProductSalesMinor, data.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
