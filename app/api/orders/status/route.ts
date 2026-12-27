import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { adminFetch, type OrderRow } from "../supabase-admin";
import { processTrackingEvents } from "../event-dispatch/worker";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses = new Set(["pending", "confirmed", "cancelled", "fulfilled"]);

function authorized(request: Request) {
  const expected = process.env.SHEET_STATUS_SECRET;
  const given = request.headers.get("x-sync-secret") || "";
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as { orderId?: unknown; status?: unknown; expectedStatus?: unknown } | null;
  if (!body || !uuid.test(String(body.orderId)) || !statuses.has(String(body.status))
    || !statuses.has(String(body.expectedStatus))) {
    return NextResponse.json({ message: "Invalid status change" }, { status: 400 });
  }

  try {
    const id = encodeURIComponent(String(body.orderId));
    const currentResponse = await adminFetch(`orders?id=eq.${id}&select=id,status,status_updated_at&limit=1`);
    if (!currentResponse.ok) throw new Error(`Order lookup failed: ${currentResponse.status}`);
    const current = (await currentResponse.json() as Pick<OrderRow, "id" | "status" | "status_updated_at">[])[0];
    if (!current) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    if (current.status === body.status) return NextResponse.json({ status: current.status, statusUpdatedAt: current.status_updated_at });
    if (current.status !== body.expectedStatus) {
      return NextResponse.json({ message: "Order changed in Supabase", status: current.status, statusUpdatedAt: current.status_updated_at }, { status: 409 });
    }
    const response = await adminFetch(`orders?id=eq.${id}&status=eq.${encodeURIComponent(current.status)}&select=status,status_updated_at`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: body.status }),
    });
    if (!response.ok) throw new Error("Order update failed");
    const changed = (await response.json() as Pick<OrderRow, "status" | "status_updated_at">[])[0];
    if (!changed) return NextResponse.json({ message: "Order changed in Supabase" }, { status: 409 });
    if (changed.status === "confirmed") after(() => processTrackingEvents().catch(() => undefined));
    return NextResponse.json({ status: changed.status, statusUpdatedAt: changed.status_updated_at });
  } catch (error) {
    console.error("Order status sync failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ message: "Status sync is unavailable" }, { status: 503 });
  }
}
