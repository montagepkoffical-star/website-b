"use client";

import { useMemo, useState } from "react";
import { formatAdminMoney, type SalesBucket } from "@/lib/admin/metrics";

function niceCeiling(maxMinor: number): number {
  if (maxMinor <= 0) return 1000000; // PKR 10,000 visual scale for empty state
  const major = maxMinor / 100;
  const magnitude = 10 ** Math.floor(Math.log10(major));
  const step = magnitude / 2;
  const rounded = Math.ceil(major / step) * step;
  return Math.max(4, rounded) * 100;
}

export default function SalesChart({
  series,
  currency,
  totalMinor,
  subtitle,
  deltaPct,
}: {
  series: SalesBucket[];
  currency: string;
  totalMinor: number;
  subtitle: string;
  deltaPct: number | null;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const maxMinor = useMemo(
    () => series.reduce((max, item) => Math.max(max, item.netSalesMinor), 0),
    [series],
  );
  const ceilingMinor = useMemo(() => niceCeiling(maxMinor), [maxMinor]);
  const yTicks = useMemo(
    () => [ceilingMinor, Math.round(ceilingMinor * 0.75), Math.round(ceilingMinor * 0.5), Math.round(ceilingMinor * 0.25), 0],
    [ceilingMinor],
  );

  const xStep = useMemo(() => {
    if (series.length <= 7) return 1;
    if (series.length <= 15) return 2;
    if (series.length <= 31) return 4;
    return Math.ceil(series.length / 8);
  }, [series.length]);

  const activeBucket = activeIndex !== null ? series[activeIndex] ?? null : null;
  const hasSales = maxMinor > 0;

  return (
    <section className="admin-card" aria-labelledby="admin-sales-chart-title">
      <div className="admin-chart-header">
        <div>
          <h2 id="admin-sales-chart-title" className="admin-card-title">
            Net sales
          </h2>
          <div className="admin-chart-figure">
            <strong className="admin-tabular">{formatAdminMoney(totalMinor, currency)}</strong>
            {deltaPct !== null && (
              <span
                className={`admin-pill ${
                  deltaPct >= 0 ? "admin-pill-success" : "admin-pill-danger"
                }`}
              >
                {deltaPct >= 0 ? `↗ +${deltaPct}%` : `↘ ${deltaPct}%`}
              </span>
            )}
            <span className="admin-chart-subtitle">{subtitle}</span>
          </div>
        </div>

        <button
          type="button"
          className="admin-btn-secondary"
          aria-expanded={showTable}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? "View chart" : "Data table"}
        </button>
      </div>

      {showTable ? (
        <div className="admin-table-wrap" style={{ maxHeight: 260, overflowY: "auto" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th className="admin-num">Orders</th>
                <th className="admin-num">Net sales</th>
              </tr>
            </thead>
            <tbody>
              {series.map((bucket) => (
                <tr key={bucket.bucketKey}>
                  <td>{bucket.fullLabel}</td>
                  <td className="admin-num admin-tabular">{bucket.orderCount}</td>
                  <td className="admin-num admin-tabular">{formatAdminMoney(bucket.netSalesMinor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-chart-stage">
          <div className="admin-chart-y admin-tabular" aria-hidden="true">
            {yTicks.map((tick) => (
              <span key={tick}>{formatAdminMoney(tick, currency)}</span>
            ))}
          </div>

          <div
            className="admin-chart-plot"
            onMouseLeave={() => setActiveIndex(null)}
          >
            <div className="admin-chart-canvas">
              {activeBucket && (
                <div className="admin-chart-tooltip admin-tabular" role="status">
                  <strong>{activeBucket.fullLabel}</strong>:{" "}
                  {formatAdminMoney(activeBucket.netSalesMinor, currency)} ({activeBucket.orderCount}{" "}
                  {activeBucket.orderCount === 1 ? "order" : "orders"})
                </div>
              )}

              <div className="admin-chart-gridlines" aria-hidden="true">
                {yTicks.map((tick) => (
                  <div key={tick} className="admin-chart-gridline" />
                ))}
              </div>

              <div
                className="admin-chart-bars"
                role="img"
                aria-label={`Net sales bar chart totaling ${formatAdminMoney(totalMinor, currency)} across ${series.length} periods.`}
              >
                {series.map((bucket, idx) => {
                  const pct = ceilingMinor > 0 ? Math.max(0, Math.min(100, (bucket.netSalesMinor / ceilingMinor) * 100)) : 0;
                  const isZero = bucket.netSalesMinor <= 0;
                  return (
                    <button
                      key={bucket.bucketKey}
                      type="button"
                      className="admin-chart-bar-col"
                      data-active={activeIndex === idx ? "true" : "false"}
                      aria-label={`${bucket.fullLabel}: ${formatAdminMoney(bucket.netSalesMinor, currency)}, ${bucket.orderCount} orders`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      onBlur={() => setActiveIndex((prev) => (prev === idx ? null : prev))}
                      onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
                    >
                      <span
                        className={`admin-chart-bar ${isZero ? "admin-chart-bar-zero" : ""}`}
                        style={{ height: isZero ? "2px" : `${Math.max(3, pct)}%` }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="admin-chart-x admin-tabular" aria-hidden="true">
              {series.map((bucket, idx) => {
                const isRegularTick = idx === 0 || idx % xStep === 0;
                const prevRegularDistance = idx % xStep === 0 ? xStep : idx % xStep;
                const showLast = idx === series.length - 1 && prevRegularDistance >= Math.max(2, Math.ceil(xStep / 2));
                const show = isRegularTick || showLast;
                return (
                  <span
                    key={bucket.bucketKey}
                    style={{
                      flex: 1,
                      textAlign: idx === 0 ? "left" : idx === series.length - 1 ? "right" : "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {show ? bucket.label : ""}
                  </span>
                );
              })}
            </div>
          </div>

          {!hasSales && (
            <p
              style={{
                position: "absolute",
                inset: "0 0 24px 0",
                display: "grid",
                placeItems: "center",
                margin: 0,
                pointerEvents: "none",
                color: "var(--admin-muted-fg)",
                fontSize: 13,
              }}
            >
              No confirmed sales in this date range.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
