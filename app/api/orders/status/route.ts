import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { adminFetch, type OrderRow } from "../supabase-admin";
import { processTrackingEvents } from "../event-dispatch/worker";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statusAliases: Record<string, string> = {
  pending: "pending",
  "pending confirmation": "pending",
  confirmed: "confirmed",
  approved: "confirmed",
  "confirmation approved": "confirmed",
  fulfilled: "fulfilled",
  delivered: "fulfilled",
  cancelled: "cancelled",
  canceled: "cancelled",
  rejected: "cancelled",
};

function normalizeStatus(value: unknown): string {
  return statusAliases[String(value ?? "").trim().toLowerCase()] ?? "";
}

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
  const nextStatus = normalizeStatus(body?.status);
  const rawExpected = body?.expectedStatus;
  const expectedStatus = rawExpected != null && String(rawExpected).trim() !== "" ? normalizeStatus(rawExpected) : "";
  if (!body || !uuid.test(String(body.orderId)) || !nextStatus || (rawExpected != null && String(rawExpected).trim() !== "" && !expectedStatus)) {
    return NextResponse.json({ message: "Invalid status change" }, { status: 400 });
  }

  try {
    const id = encodeURIComponent(String(body.orderId));
    const currentResponse = await adminFetch(`orders?id=eq.${id}&select=id,status,status_updated_at&limit=1`);
    if (!currentResponse.ok) throw new Error(`Order lookup failed: ${currentResponse.status}`);
    const current = (await currentResponse.json() as Pick<OrderRow, "id" | "status" | "status_updated_at">[])[0];
    if (!current) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    if (current.status === nextStatus) return NextResponse.json({ status: current.status, statusUpdatedAt: current.status_updated_at });
    if (expectedStatus && current.status !== expectedStatus) {
      return NextResponse.json({ message: "Order changed in Supabase", status: current.status, statusUpdatedAt: current.status_updated_at }, { status: 409 });
    }
    const response = await adminFetch(`orders?id=eq.${id}&status=eq.${encodeURIComponent(current.status)}&select=status,status_updated_at`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: nextStatus }),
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
