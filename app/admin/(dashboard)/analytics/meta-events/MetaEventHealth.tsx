"use client";

import Link from "next/link";
import { Activity, ArrowLeft, ArrowUpRight, CircleAlert, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type EventRow = {
  id: string; order_id: string; event_name: string; event_id: string;
  status: string; attempts: number; created_at: string; sent_at: string | null;
  last_error: string | null; match_keys_sent?: string[];
  meta_http_status?: number | null; meta_events_received?: number | null;
  meta_trace_id?: string | null;
};
type Daily = { day: string; total: number; sent: number; failed: number; pending: number };
type QualityEvent = {
  event_name: string;
  event_match_quality?: {
    composite_score?: number;
    match_key_feedback?: { identifier: string; coverage?: { percentage?: number } }[];
    diagnostics?: { name: string; description?: string; solution?: string; percentage?: number; affected_event_count?: number }[];
  };
};
type Payload = {
  fetchedAt: string;
  delivery: {
    events: EventRow[]; hasMatchKeyHistory: boolean;
    summaryState: "ready" | "migration_needed";
    summary: null | { total: number; sent: number; failed: number; pending: number; purchase: number; orderSubmitted: number; daily: Daily[] };
  };
  quality: { state: "loading" | "ready" | "unavailable" | "not_configured"; events: QualityEvent[] };
};

const keyLabels: Record<string, string> = {
  em: "Email", ph: "Phone", fn: "First name", ln: "Surname", ct: "City",
  st: "Province", zp: "Postcode", country: "Country", external_id: "External ID",
  client_ip_address: "IP", client_user_agent: "User agent", fbp: "Browser ID", fbc: "Click ID",
};
const metaKeyLabels: Record<string, string> = {
  email: "Email", phone: "Phone", ip_address: "IP", user_agent: "User agent",
  external_id: "External ID", fbp: "Browser ID", fbc: "Click ID",
};
const number = (n: number) => new Intl.NumberFormat("en-PK").format(n);
const dateTime = (value: string) => new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }).format(new Date(value));

export function HealthSkeleton() {
  return <div className="admin-page-stack meta-health" aria-busy="true" aria-label="Loading Meta event health">
    <div className="meta-health-head"><div><div className="meta-skeleton meta-skeleton-title" /><div className="meta-skeleton meta-skeleton-line" /></div></div>
    <div className="meta-health-kpis">{[0, 1, 2, 3].map(n => <div className="admin-kpi-card" key={n}><div className="meta-skeleton meta-skeleton-line" /><div className="meta-skeleton meta-skeleton-number" /></div>)}</div>
    <div className="meta-health-main"><div className="admin-card meta-health-chart"><div className="meta-skeleton meta-skeleton-line" /><div className="meta-skeleton meta-skeleton-chart" /></div><div className="admin-card"><div className="meta-skeleton meta-skeleton-line" /><div className="meta-skeleton meta-skeleton-chart" /></div></div>
    <div className="admin-card"><div className="meta-skeleton meta-skeleton-line" />{[0, 1, 2].map(n => <div className="meta-skeleton meta-skeleton-row" key={n} />)}</div>
  </div>;
}

function TrendChart({ daily }: { daily: Daily[] }) {
  const days = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - 29 + index);
    const day = date.toISOString().slice(0, 10);
    return daily.find(row => row.day === day) ?? { day, total: 0, sent: 0, failed: 0, pending: 0 };
  });
  const max = Math.max(1, ...days.map(row => row.total));
  if (!daily.length) return <div className="meta-health-empty">No server events in the last 30 days.</div>;
  return <>
    <div className="meta-health-legend"><span><i className="meta-legend-sent" /> API accepted</span><span><i className="meta-legend-pending" /> Pending</span><span><i className="meta-legend-failed" /> Failed</span></div>
    <div className="meta-health-bars" role="img" aria-label="Daily server event volume for the last 30 days. Values are available in the table below.">
      {days.map(row => <div className="meta-health-bar" key={row.day} title={`${row.day}: ${row.sent} accepted, ${row.pending} pending, ${row.failed} failed`}>
        <span className="meta-bar-sent" style={{ height: `${row.sent / max * 100}%` }} />
        <span className="meta-bar-pending" style={{ height: `${row.pending / max * 100}%` }} />
        <span className="meta-bar-failed" style={{ height: `${row.failed / max * 100}%` }} />
      </div>)}
    </div>
    <p className="meta-health-axis">30 days ago <span>Today</span></p>
    <details className="meta-health-chart-data"><summary>View daily values</summary><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date (UTC)</th><th>Accepted</th><th>Pending</th><th>Failed</th></tr></thead><tbody>{days.map(row => <tr key={row.day}><td>{row.day}</td><td>{row.sent}</td><td>{row.pending}</td><td>{row.failed}</td></tr>)}</tbody></table></div></details>
  </>;
}

export default function MetaEventHealth() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("all");
  const load = useCallback(async (signal?: AbortSignal, forceQuality = false) => {
    setRefreshing(true);
    setError("");
    const qualityPromise = fetch(`/api/admin/meta-events?part=quality${forceQuality ? "&fresh=1" : ""}`, { cache: "no-store", signal })
      .then(async response => response.ok ? (await response.json() as { quality: Payload["quality"] }).quality : { state: "unavailable" as const, events: [] })
      .catch(() => ({ state: "unavailable" as const, events: [] }));
    try {
      const response = await fetch("/api/admin/meta-events?part=delivery", { cache: "no-store", signal });
      if (!response.ok) throw new Error("Could not load Meta event health. Try again.");
      const next = await response.json() as Pick<Payload, "delivery" | "fetchedAt">;
      if (!signal?.aborted) setData({ ...next, quality: { state: "loading", events: [] } });
      const quality = await qualityPromise;
      if (!signal?.aborted) setData({ ...next, quality });
    } catch (caught) {
      if (!signal?.aborted) setError(caught instanceof Error ? caught.message : "Could not load Meta event health.");
    } finally {
      if (!signal?.aborted) setRefreshing(false);
    }
  }, []);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load]);
  if (!data && !error) return <HealthSkeleton />;
  const summary = data?.delivery.summary;
  const events = data?.delivery.events.filter(event => filter === "all" || event.status === filter) ?? [];
  const qualityEvents = data?.quality.events.filter(event => ["OrderSubmitted", "Purchase"].includes(event.event_name)) ?? [];
  return <div className="admin-page-stack meta-health">
    <div className="admin-page-head meta-health-head"><div><Link href="/admin/analytics" className="meta-health-back"><ArrowLeft size={15} /> Analytics</Link><h1 className="admin-page-title">Meta Event Health</h1><p className="admin-page-subtitle">Server delivery, match signal coverage, and Meta quality diagnostics.</p></div><button className="admin-btn-secondary" type="button" onClick={() => void load(undefined, true)} disabled={refreshing}><RefreshCw size={15} className={refreshing ? "meta-spin" : ""} /> Refresh</button></div>
    {error && <div className="admin-alert admin-alert-danger" role="alert"><CircleAlert size={18} /><span>{error}</span></div>}
    {!data ? null : <>
      <div className="meta-health-note"><Activity size={17} /><span><strong>API accepted is not a confirmed match.</strong> Meta does not return per-order matched status or the key that matched. Quality metrics below are aggregate.</span></div>
      {data.delivery.summaryState !== "ready" && <div className="admin-alert admin-alert-warning" role="status"><span>Delivery summary needs the Meta Event Health database migration. Recent event rows are still shown.</span></div>}
      <div className="meta-health-kpis">
        {[["Created", summary?.total], ["API accepted", summary?.sent], ["Pending / retrying", summary?.pending], ["Failed", summary?.failed]].map(([label, value]) => <div className="admin-kpi-card" key={String(label)}><span className="admin-kpi-label">{label}</span><strong className="admin-kpi-value admin-tabular">{typeof value === "number" ? number(value) : "—"}</strong><span className="meta-health-kpi-foot">Last 30 days · server events</span></div>)}
      </div>
      <div className="meta-health-main">
        <section className="admin-card meta-health-chart" aria-labelledby="delivery-trend"><div className="admin-card-head"><div><h2 className="admin-card-title" id="delivery-trend">Delivery trend</h2><p className="meta-health-caption">Created events by day · UTC</p></div></div>{summary ? <TrendChart daily={summary.daily} /> : <div className="meta-health-empty">Apply the database migration to see the daily chart.</div>}</section>
        <section className="admin-card" aria-labelledby="quality-heading"><div className="admin-card-head"><div><h2 className="admin-card-title" id="quality-heading">Meta match quality</h2><p className="meta-health-caption">Aggregate dataset metrics · up to 5 minutes cached</p></div></div>
          {data.quality.state === "loading" ? <div className="meta-skeleton meta-skeleton-chart" aria-label="Loading Meta quality data" /> : data.quality.state !== "ready" ? <div className="meta-health-empty"><strong>{data.quality.state === "not_configured" ? "Meta token not configured" : "Quality data unavailable"}</strong><p>Delivery tracking still works. Check dataset quality access for the server token in Meta Business Settings.</p></div> : qualityEvents.length === 0 ? <div className="meta-health-empty">Meta has no quality score for these event types yet.</div> : <div className="meta-quality-list">{qualityEvents.map(event => <div className="meta-quality-event" key={event.event_name}><div><strong>{event.event_name}</strong><span>Event Match Quality</span></div><strong className="meta-quality-score">{typeof event.event_match_quality?.composite_score === "number" ? `${event.event_match_quality.composite_score.toFixed(1)} / 10` : "—"}</strong></div>)}</div>}
          <p className="meta-health-caption">This score cannot identify which individual orders matched.</p>
        </section>
      </div>
      <div className="meta-health-main">
        <section className="admin-card" aria-labelledby="coverage-heading"><div className="admin-card-head"><h2 className="admin-card-title" id="coverage-heading">Match-key coverage</h2></div><p className="meta-health-caption">Meta’s percentage of events with each key. This is not a match success rate.</p>
          {data.quality.state === "loading" ? <div className="meta-skeleton meta-skeleton-chart" aria-label="Loading match-key coverage" /> : qualityEvents.some(event => event.event_match_quality?.match_key_feedback?.length) ? qualityEvents.map(event => <div key={event.event_name} className="meta-coverage-group"><h3>{event.event_name}</h3>{event.event_match_quality?.match_key_feedback?.map(key => <div className="meta-coverage-row" key={key.identifier}><span>{metaKeyLabels[key.identifier] ?? key.identifier}</span><div className="meta-coverage-track"><span style={{ width: `${Math.min(100, Math.max(0, key.coverage?.percentage ?? 0))}%` }} /></div><strong>{typeof key.coverage?.percentage === "number" ? `${key.coverage.percentage.toFixed(0)}%` : "—"}</strong></div>)}</div>) : <div className="meta-health-empty">No Meta match-key coverage is available.</div>}
        </section>
        <section className="admin-card" aria-labelledby="issues-heading"><div className="admin-card-head"><h2 className="admin-card-title" id="issues-heading">Meta diagnostics</h2></div>{data.quality.state === "loading" ? <div className="meta-skeleton meta-skeleton-chart" aria-label="Loading Meta diagnostics" /> : qualityEvents.flatMap(event => (event.event_match_quality?.diagnostics ?? []).map(issue => ({ ...issue, event: event.event_name }))).length ? qualityEvents.flatMap(event => (event.event_match_quality?.diagnostics ?? []).map(issue => ({ ...issue, event: event.event_name }))).map((issue, index) => <div className="meta-issue" key={`${issue.event}-${issue.name}-${index}`}><div><strong>{issue.name}</strong><span className="admin-pill admin-pill-warning">{issue.event}</span></div><p>{issue.description}</p>{issue.solution && <p><b>Recommended:</b> {issue.solution}</p>}{typeof issue.affected_event_count === "number" && <small>{number(issue.affected_event_count)} affected events{typeof issue.percentage === "number" ? ` · ${issue.percentage.toFixed(1)}%` : ""}</small>}</div>) : <div className="meta-health-empty">No Meta diagnostics available.</div>}</section>
      </div>
      <section className="admin-card" aria-labelledby="ledger-heading"><div className="admin-card-head meta-health-ledger-head"><div><h2 className="admin-card-title" id="ledger-heading">Recent server events</h2><p className="meta-health-caption">Latest 50 created in the last 30 days · browser Pixel events are not in this ledger</p></div><label className="meta-health-filter">Status<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All</option><option value="sent">API accepted</option><option value="pending">Pending</option><option value="processing">Processing</option><option value="failed">Failed</option></select></label></div>
        {!data.delivery.hasMatchKeyHistory && <p className="meta-health-caption">Match-key evidence will appear for new sends after the database migration is applied.</p>}
        {events.length === 0 ? <div className="meta-health-empty">No events for this status in the recent ledger.</div> : <div className="admin-table-wrap meta-health-table-wrap"><table className="admin-table meta-health-table"><thead><tr><th>Event / order</th><th>Created</th><th>Status</th><th>Attempts</th><th>Keys sent</th><th>Meta response</th></tr></thead><tbody>{events.map(event => <tr key={event.id}><td><strong>{event.event_name}</strong><Link href={`/admin/orders/${event.order_id}`}>Order {event.order_id.slice(0, 8)} <ArrowUpRight size={13} /></Link><small>ID {event.event_id}</small></td><td>{dateTime(event.created_at)}<small>{event.sent_at ? `Sent ${dateTime(event.sent_at)}` : ""}</small></td><td><span className={`admin-pill ${event.status === "sent" ? "admin-pill-success" : event.status === "failed" ? "admin-pill-danger" : "admin-pill-warning"}`}>{event.status === "sent" ? "API accepted" : event.status}</span></td><td className="admin-tabular">{event.attempts}</td><td><div className="meta-key-list">{event.match_keys_sent?.length ? event.match_keys_sent.map(key => <span key={key}>{keyLabels[key] ?? key}</span>) : <span className="meta-key-unavailable">Not recorded</span>}</div></td><td>{event.meta_http_status ?? "—"}{typeof event.meta_events_received === "number" ? ` · ${event.meta_events_received} received` : ""}{event.last_error && <small className="meta-error-text">{event.last_error}</small>}</td></tr>)}</tbody></table></div>}
      </section>
      <p className="meta-health-updated">Loaded {dateTime(data.fetchedAt)} PKT · <a href="https://business.facebook.com/events_manager2" target="_blank" rel="noopener noreferrer">Open Meta Events Manager <ArrowUpRight size={13} /></a></p>
    </>}
  </div>;
}
