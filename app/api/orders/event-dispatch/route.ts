import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processTrackingEvents } from "./worker";

export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization");
  if (!expected || !supplied) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const a = Buffer.from(supplied);
  const b = Buffer.from(`Bearer ${expected}`);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await processTrackingEvents(), { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Event dispatch unavailable" }, { status: 503 });
  }
}
