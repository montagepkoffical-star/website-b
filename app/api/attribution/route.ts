import { NextRequest, NextResponse } from "next/server";
import { applyAttributionCookies } from "@/lib/meta/cookies";
import { applyUtmCookie } from "@/lib/meta/utm-cookies";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    fbclid?: unknown;
    externalId?: unknown;
    utm?: unknown;
  } | null;

  const response = NextResponse.json(
    { ok: true },
    { headers: { "cache-control": "no-store" } },
  );

  applyAttributionCookies(request, response, {
    fbclid: typeof body?.fbclid === "string" ? body.fbclid : null,
    externalId: typeof body?.externalId === "string" ? body.externalId : null,
  });

  applyUtmCookie(request, response, body?.utm, { skipRequestUrlCapture: true });

  return response;
}
