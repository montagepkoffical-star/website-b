import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { resolveDateRange } from "@/lib/admin/metrics";
import { getOverviewDashboardData } from "@/lib/admin/queries";

export async function GET(request: NextRequest) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const range = resolveDateRange({
    preset: sp.get("preset"),
    from: sp.get("from"),
    to: sp.get("to"),
  });

  if (!range.valid) {
    return NextResponse.json({ message: range.error || "Invalid date range" }, { status: 400 });
  }

  try {
    const data = await getOverviewDashboardData(auth.supabase, range);
    return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load overview data";
    return NextResponse.json({ message }, { status: 503 });
  }
}
