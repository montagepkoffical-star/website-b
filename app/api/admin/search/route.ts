import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { searchAdminRecords } from "@/lib/admin/queries";

export async function GET(request: NextRequest) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const q = request.nextUrl.searchParams.get("q") ?? "";
  try {
    const results = await searchAdminRecords(auth.supabase, q);
    return NextResponse.json(results, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Search is temporarily unavailable." }, { status: 503 });
  }
}
