import { NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminFetch } from "@/app/api/orders/supabase-admin";

type EventRow = {
  id: string; order_id: string; event_name: string; event_id: string;
  status: string; attempts: number; created_at: string; sent_at: string | null;
  last_error: string | null; match_keys_sent?: string[];
  meta_http_status?: number | null; meta_events_received?: number | null;
  meta_trace_id?: string | null;
};

const eventColumns = "id,order_id,event_name,event_id,status,attempts,created_at,sent_at,last_error,match_keys_sent,meta_http_status,meta_events_received,meta_trace_id";
const fallbackColumns = "id,order_id,event_name,event_id,status,attempts,created_at,sent_at,last_error";
const datasetId = "879231076673243";

async function getDeliveryData() {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const filter = `created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=50`;
  let eventsResponse = await adminFetch(`order_tracking_events?select=${eventColumns}&${filter}`);
  let hasMatchKeyHistory = true;
  if (eventsResponse.status === 400) {
    hasMatchKeyHistory = false;
    eventsResponse = await adminFetch(`order_tracking_events?select=${fallbackColumns}&${filter}`);
  }
  if (!eventsResponse.ok) throw new Error(`Event list unavailable (${eventsResponse.status})`);
  const events = await eventsResponse.json() as EventRow[];
  const summaryResponse = await adminFetch("rpc/meta_event_health_summary", {
    method: "POST", body: JSON.stringify({ p_days: 30 }),
  });
  if (!summaryResponse.ok) {
    return { events, hasMatchKeyHistory, summary: null, summaryState: "migration_needed" as const };
  }
  const summary = await summaryResponse.json() as {
    total: number; sent: number; failed: number; pending: number;
    purchase: number; orderSubmitted: number;
    daily: { day: string; total: number; sent: number; failed: number; pending: number }[];
  };
  return { events, hasMatchKeyHistory, summary, summaryState: "ready" as const };
}

type QualityEvent = {
  event_name: string;
  event_match_quality?: {
    composite_score?: number;
    match_key_feedback?: { identifier: string; coverage?: { percentage?: number } }[];
    diagnostics?: { name: string; description?: string; solution?: string; percentage?: number; affected_event_count?: number }[];
  };
};

async function getMetaQuality(fresh: boolean) {
  const token = process.env.META_DATASET_QUALITY_ACCESS_TOKEN || process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) return { state: "not_configured" as const, events: [] as QualityEvent[] };
  const url = new URL("https://graph.facebook.com/v27.0/dataset_quality");
  url.searchParams.set("dataset_id", datasetId);
  url.searchParams.set("fields", "web{event_name,event_match_quality{composite_score,match_key_feedback{identifier,coverage{percentage}},diagnostics{name,description,solution,percentage,affected_event_count}}}");
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 300 } }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return { state: "unavailable" as const, events: [] as QualityEvent[] };
    const body = await response.json() as { web?: QualityEvent[] };
    return { state: "ready" as const, events: Array.isArray(body.web) ? body.web : [] };
  } catch {
    return { state: "unavailable" as const, events: [] as QualityEvent[] };
  }
}

export async function GET(request: Request) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;
  const part = new URL(request.url).searchParams.get("part");
  if (part !== "delivery" && part !== "quality") {
    return NextResponse.json({ message: "Invalid data request" }, { status: 400 });
  }
  try {
    const result = part === "delivery" ? { delivery: await getDeliveryData() } : { quality: await getMetaQuality(new URL(request.url).searchParams.get("fresh") === "1") };
    return NextResponse.json({ ...result, fetchedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ message: "Meta event health is temporarily unavailable." }, {
      status: 503, headers: { "Cache-Control": "private, no-store" },
    });
  }
}
