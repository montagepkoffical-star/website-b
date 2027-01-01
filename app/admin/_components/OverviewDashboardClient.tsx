"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ChevronRight,
  CircleAlert,
  Clock,
  Coins,
  LoaderCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TriangleAlert,
  Truck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatAdminMoney,
  getOrderStatusMeta,
  getPaymentStatusMeta,
  type DatePreset,
} from "@/lib/admin/metrics";
import type { OverviewDashboardData } from "@/lib/admin/queries";
import DateRangePicker from "./DateRangePicker";
import SalesChart from "./SalesChart";
import StatusBadge from "./StatusBadge";

function TrendPill({ pct }: { pct: number | null }) {
  if (pct === null) {
    return <span className="admin-pill admin-pill-neutral">No prior baseline</span>;
  }
  const positive = pct >= 0;
  return (
    <span className={`admin-pill ${positive ? "admin-pill-success" : "admin-pill-danger"}`}>
      {positive ? `↗ +${pct}%` : `↘ ${pct}%`}
    </span>
  );
}

export default function OverviewDashboardClient({
  initialData,
}: {
  initialData: OverviewDashboardData;
}) {
  const [data, setData] = useState<OverviewDashboardData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const pendingScrollYRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingScrollYRef.current === null) return;
    const targetY = pendingScrollYRef.current;
    pendingScrollYRef.current = null;
    window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
  }, [data]);

  async function loadRange(next: { preset: DatePreset; from?: string; to?: string }) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (typeof window !== "undefined") {
      pendingScrollYRef.current = window.scrollY;
    }
    setRefreshing(true);
    setFetchError("");

    const params = new URLSearchParams({ preset: next.preset });
    if (next.preset === "custom" && next.from && next.to) {
      params.set("from", next.from);
      params.set("to", next.to);
    }

    const nextUrl = `/admin?${params.toString()}`;
    if (typeof window !== "undefined") {
      window.history.replaceState(window.history.state, "", nextUrl);
    }

    try {
      const response = await fetch(`/api/admin/overview?${params.toString()}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.message || "Could not refresh overview.");
      }
      if (!controller.signal.aborted) {
        setData(body as OverviewDashboardData);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setFetchError(err instanceof Error ? err.message : "Could not refresh overview.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setRefreshing(false);
      }
    }
  }

  function retryCurrent() {
    void loadRange({
      preset: data.range.preset,
      from: data.range.startDate,
      to: data.range.endDate,
    });
  }

  const metrics = data.metrics;
  const attention = data.attention;
  const maxUnits =
    data.bestSellers?.reduce((max, item) => Math.max(max, item.unitsSold), 0) || 1;

  return (
    <>
      <div className="admin-page-head">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h1 className="admin-page-title">Overview</h1>
          {refreshing && <LoaderCircle size={18} aria-label="Refreshing metrics" />}
        </div>

        <DateRangePicker
          preset={data.range.preset}
          label={data.range.label}
          startDate={data.range.startDate}
          endDate={data.range.endDate}
          onSelect={(next) => void loadRange(next)}
        />
      </div>

      {fetchError && (
        <div className="admin-alert admin-alert-danger" role="alert">
          <CircleAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ flex: 1 }}>{fetchError}</span>
          <button type="button" className="admin-btn-secondary" onClick={retryCurrent}>
            <RefreshCw size={14} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <section className="admin-kpi-grid" aria-label="Key metrics">
        <article className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Net sales</span>
            <span className="admin-kpi-icon" aria-hidden="true">
              <Coins />
            </span>
          </div>
          {metrics ? (
            <>
              <div className="admin-kpi-value admin-tabular">
                {formatAdminMoney(metrics.netSalesMinor, data.currency)}
              </div>
              <div className="admin-kpi-foot">
                <TrendPill pct={metrics.comparison.netSalesPct} />
              </div>
            </>
          ) : (
            <div className="admin-alert admin-alert-danger" role="alert">
              <span>{data.errors.metrics || "Unavailable"}</span>
            </div>
          )}
        </article>

        <article className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Total orders</span>
            <span className="admin-kpi-icon" aria-hidden="true">
              <ShoppingBag />
            </span>
          </div>
          {metrics ? (
            <>
              <div className="admin-kpi-value admin-tabular">{metrics.totalOrders}</div>
              <div className="admin-kpi-foot">
                <TrendPill pct={metrics.comparison.totalOrdersPct} />
              </div>
            </>
          ) : (
            <div className="admin-alert admin-alert-danger" role="alert">
              <span>{data.errors.metrics || "Unavailable"}</span>
            </div>
          )}
        </article>

        <article className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Pending orders</span>
            <span className="admin-kpi-icon" aria-hidden="true">
              <Clock />
            </span>
          </div>
          {attention ? (
            <>
              <div className="admin-kpi-value admin-tabular">{attention.newOrders}</div>
              <div className="admin-kpi-foot">
                {attention.newOrders > 0 ? (
                  <span className="admin-pill admin-pill-warning">Needs attention</span>
                ) : (
                  <span className="admin-pill admin-pill-success">All caught up</span>
                )}
              </div>
            </>
          ) : (
            <div className="admin-alert admin-alert-danger" role="alert">
              <span>{data.errors.attention || "Unavailable"}</span>
            </div>
          )}
        </article>

        <article className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Average order value</span>
            <span className="admin-kpi-icon" aria-hidden="true">
              <Tag />
            </span>
          </div>
          {metrics ? (
            <>
              <div className="admin-kpi-value admin-tabular">
                {metrics.averageOrderValueMinor !== null
                  ? formatAdminMoney(metrics.averageOrderValueMinor, data.currency)
                  : "—"}
              </div>
              <div className="admin-kpi-foot">
                {metrics.averageOrderValueMinor !== null ? (
                  <TrendPill pct={metrics.comparison.aovPct} />
                ) : (
                  <span className="admin-pill admin-pill-neutral">No confirmed orders</span>
                )}
              </div>
            </>
          ) : (
            <div className="admin-alert admin-alert-danger" role="alert">
              <span>{data.errors.metrics || "Unavailable"}</span>
            </div>
          )}
        </article>
      </section>

      {/* Middle Row: Sales Chart + Needs Attention */}
      <div className="admin-mid-grid">
        {metrics ? (
          <SalesChart
            series={data.series}
            currency={data.currency}
            totalMinor={metrics.netSalesMinor}
            subtitle={`Confirmed & fulfilled orders (${data.range.label})`}
            deltaPct={metrics.comparison.netSalesPct}
          />
        ) : (
          <section className="admin-card">
            <h2 className="admin-card-title">Net sales</h2>
            <div className="admin-empty-state">
              <strong>Sales data unavailable</strong>
              <p style={{ margin: 0 }}>{data.errors.metrics}</p>
              <button type="button" className="admin-btn-secondary" onClick={retryCurrent}>
                Retry
              </button>
            </div>
          </section>
        )}

        <section className="admin-card" aria-labelledby="admin-attention-title">
          <div className="admin-card-head">
            <h2 id="admin-attention-title" className="admin-card-title">
              Needs attention
            </h2>
          </div>

          {attention ? (
            <div className="admin-attention-list">
              <Link href="/admin/orders?status=pending" className="admin-attention-row">
                <span
                  className="admin-attention-icon"
                  style={{
                    background: "var(--admin-status-warning-bg)",
                    color: "var(--admin-status-warning-fg)",
                  }}
                >
                  <ShoppingCart aria-hidden="true" />
                </span>
                <span className="admin-attention-label">New orders</span>
                <span className="admin-pill admin-pill-warning admin-tabular">
                  {attention.newOrders}
                </span>
                <ChevronRight className="admin-attention-chevron" aria-hidden="true" />
              </Link>

              <Link href="/admin/orders?status=confirmed" className="admin-attention-row">
                <span
                  className="admin-attention-icon"
                  style={{
                    background: "var(--admin-status-info-bg)",
                    color: "var(--admin-status-info-fg)",
                  }}
                >
                  <Truck aria-hidden="true" />
                </span>
                <span className="admin-attention-label">To dispatch</span>
                <span className="admin-pill admin-pill-info admin-tabular">
                  {attention.toDispatch}
                </span>
                <ChevronRight className="admin-attention-chevron" aria-hidden="true" />
              </Link>

              <Link href="/admin/products?stock=low" className="admin-attention-row">
                <span
                  className="admin-attention-icon"
                  style={{
                    background: "var(--admin-status-danger-bg)",
                    color: "var(--admin-status-danger-fg)",
                  }}
                >
                  <TriangleAlert aria-hidden="true" />
                </span>
                <span className="admin-attention-label">Low stock products</span>
                <span className="admin-pill admin-pill-danger admin-tabular">
                  {attention.lowStockProducts}
                </span>
                <ChevronRight className="admin-attention-chevron" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="admin-empty-state">
              <strong>Alerts unavailable</strong>
              <button type="button" className="admin-btn-secondary" onClick={retryCurrent}>
                Retry
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Lower Row: Recent Orders + Best-selling Products */}
      <div className="admin-low-grid">
        <section className="admin-card" aria-labelledby="admin-recent-orders-title">
          <div className="admin-card-head">
            <h2 id="admin-recent-orders-title" className="admin-card-title">
              Recent orders
            </h2>
            <Link href="/admin/orders" className="admin-link-more">
              View all <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {!data.recentOrders ? (
            <div className="admin-empty-state">
              <strong>Couldn’t load recent orders</strong>
              <button type="button" className="admin-btn-secondary" onClick={retryCurrent}>
                Retry
              </button>
            </div>
          ) : data.recentOrders.length === 0 ? (
            <div className="admin-empty-state">
              <strong>No orders in {data.range.label.toLowerCase()}</strong>
              <p style={{ margin: 0 }}>New website and WhatsApp orders will appear here automatically.</p>
            </div>
          ) : (
            <>
              <div className="admin-table-wrap admin-table-wrap-overview">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th className="admin-num">Amount</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <Link href={`/admin/orders/${order.id}`} className="admin-order-link admin-tabular">
                            #{order.orderNumber}
                          </Link>
                        </td>
                        <td>
                          <div>{order.customerName}</div>
                          <small style={{ color: "var(--admin-muted-fg)", fontSize: 11 }}>
                            {order.sourceLabel}
                            {order.utmCampaign ? ` · ${order.utmCampaign}` : ""}
                          </small>
                        </td>
                        <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                          {formatAdminMoney(order.totalMinor, order.currency)}
                        </td>
                        <td>
                          <StatusBadge meta={getPaymentStatusMeta(order.status)} />
                        </td>
                        <td>
                          <StatusBadge meta={getOrderStatusMeta(order.status)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="admin-order-cards">
                {data.recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/admin/orders/${order.id}`}
                    className="admin-order-mobile-card"
                  >
                    <div className="admin-order-mobile-top">
                      <strong className="admin-tabular">#{order.orderNumber}</strong>
                      <strong className="admin-tabular">
                        {formatAdminMoney(order.totalMinor, order.currency)}
                      </strong>
                    </div>
                    <div style={{ fontSize: 13, color: "var(--admin-muted-fg)" }}>
                      {order.customerName} · {order.sourceLabel}
                      {order.utmCampaign ? ` (${order.utmCampaign})` : ""}
                    </div>
                    <div className="admin-order-mobile-badges">
                      <StatusBadge meta={getPaymentStatusMeta(order.status)} />
                      <StatusBadge meta={getOrderStatusMeta(order.status)} />
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="admin-card" aria-labelledby="admin-bestsellers-title">
          <div className="admin-card-head">
            <h2 id="admin-bestsellers-title" className="admin-card-title">
              Best-selling products
            </h2>
            <Link href="/admin/analytics" className="admin-link-more">
              View report <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {!data.bestSellers ? (
            <div className="admin-empty-state">
              <strong>Couldn’t load best sellers</strong>
              <button type="button" className="admin-btn-secondary" onClick={retryCurrent}>
                Retry
              </button>
            </div>
          ) : data.bestSellers.length === 0 ? (
            <div className="admin-empty-state">
              <strong>No sold products in this range</strong>
              <p style={{ margin: 0 }}>Confirmed and fulfilled order items appear here.</p>
            </div>
          ) : (
            <div className="admin-bestseller-list">
              {data.bestSellers.map((product) => {
                const ratioPct = Math.max(4, Math.round((product.unitsSold / maxUnits) * 100));
                return (
                  <Link
                    key={product.productId}
                    href={`/admin/products?q=${encodeURIComponent(product.name)}`}
                    className="admin-bestseller-row"
                  >
                    <div className="admin-product-thumb">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          fill
                          sizes="52px"
                        />
                      ) : (
                        <Package size={20} aria-hidden="true" style={{ color: "var(--admin-muted-fg)" }} />
                      )}
                    </div>

                    <div className="admin-bestseller-body">
                      <div className="admin-bestseller-top">
                        <span className="admin-bestseller-name" title={product.name}>
                          {product.name}
                        </span>
                        <span className="admin-bestseller-rev admin-tabular">
                          {formatAdminMoney(product.netProductSalesMinor, data.currency)}
                        </span>
                      </div>
                      <span className="admin-bestseller-units admin-tabular">
                        Sold {product.unitsSold}
                      </span>
                      <div
                        className="admin-progress-track"
                        role="progressbar"
                        aria-valuenow={product.unitsSold}
                        aria-valuemin={0}
                        aria-valuemax={maxUnits}
                        aria-label={`${product.name}: ${product.unitsSold} units sold out of top ${maxUnits}`}
                      >
                        <div className="admin-progress-fill" style={{ width: `${ratioPct}%` }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Campaign & UTM Attribution Snapshot */}
      {data.attribution && (
        <section className="admin-card" aria-labelledby="admin-overview-attribution-title">
          <div className="admin-card-head" style={{ flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 id="admin-overview-attribution-title" className="admin-card-title">
                Ad Campaigns &amp; UTM Attribution ({data.range.label})
              </h2>
              <span className="admin-pill admin-pill-info admin-tabular">
                {data.attribution.utmTrackedOrders}/{data.attribution.totalOrders} UTM tracked ({data.attribution.utmCoveragePct}%)
              </span>
              <span className="admin-pill admin-pill-success admin-tabular">
                {data.attribution.utmSalesSharePct}% of net sales
              </span>
            </div>
            <Link href="/admin/analytics" className="admin-link-more">
              Full UTM report <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {data.attribution.topCampaigns.length === 0 ? (
            <div className="admin-empty-state">
              <strong>No orders in {data.range.label.toLowerCase()}</strong>
              <p style={{ margin: 0 }}>Orders tagged with UTM parameters will be summarized here.</p>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Campaign / Traffic Group</th>
                    <th className="admin-num">Orders</th>
                    <th className="admin-num">Confirm %</th>
                    <th className="admin-num">Net sales</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attribution.topCampaigns.map((camp) => (
                    <tr key={camp.key}>
                      <td>
                        {camp.filterCampaign ? (
                          <Link
                            href={`/admin/orders?campaign=${encodeURIComponent(camp.filterCampaign)}`}
                            className="admin-order-link"
                          >
                            {camp.label}
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 500, color: "var(--admin-muted-fg)" }}>{camp.label}</span>
                        )}
                        {camp.sourceLabel && (
                          <small style={{ display: "block", color: "var(--admin-muted-fg)", fontSize: 12 }}>
                            {camp.sourceLabel}
                          </small>
                        )}
                      </td>
                      <td className="admin-num admin-tabular">
                        {camp.totalOrders} ({camp.confirmedOrders} ok)
                      </td>
                      <td className="admin-num admin-tabular">
                        <span
                          className={`admin-pill ${
                            camp.confirmationRatePct >= 65
                              ? "admin-pill-success"
                              : camp.confirmationRatePct >= 40
                                ? "admin-pill-warning"
                                : "admin-pill-danger"
                          }`}
                        >
                          {camp.confirmationRatePct}%
                        </span>
                      </td>
                      <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                        {formatAdminMoney(camp.netSalesMinor, data.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
