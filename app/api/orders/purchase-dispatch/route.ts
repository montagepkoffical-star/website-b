import { NextResponse } from "next/server";

// Legacy Supabase webhooks may still point here. The outbox worker owns delivery.
export async function POST() {
  return NextResponse.json({ skipped: true, reason: "Replaced by order tracking outbox" });
}

export async function GET() {
  return NextResponse.json({ message: "Replaced by order tracking outbox" }, { status: 410 });
}
