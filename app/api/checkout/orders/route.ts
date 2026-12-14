import { NextResponse } from "next/server";

// Checkout remains closed until the transactional order RPC and its private
// receipt access policy are installed. Never report a successful local order.
export async function POST() {
  return NextResponse.json({ message: "Ordering is not configured yet. Your cart and details have not been submitted." }, { status: 503, headers: { "cache-control": "no-store" } });
}
