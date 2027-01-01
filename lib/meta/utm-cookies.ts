import type { NextRequest, NextResponse } from "next/server";
import {
  UTM_COOKIE_MAX_AGE_SECONDS,
  UTM_COOKIE_NAME,
  extractUtmTouchFromSearch,
  hasUtmSignals,
  mergeUtmAttribution,
  parseUtmCookie,
  sanitizeUtmAttributionState,
  serializeUtmCookie,
  type UtmAttributionState,
} from "./utm";

export function applyUtmCookie(
  request: NextRequest,
  response: NextResponse,
  overrideUtmRaw?: unknown,
): UtmAttributionState | undefined {
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const existingUtmRaw = request.cookies.get(UTM_COOKIE_NAME)?.value;
  const existingUtm = parseUtmCookie(existingUtmRaw);
  const overrideUtm = overrideUtmRaw ? sanitizeUtmAttributionState(overrideUtmRaw) : undefined;
  const urlIncoming = extractUtmTouchFromSearch(request.nextUrl.searchParams, {
    pathname: request.nextUrl.pathname,
    referrer: request.headers.get("referer") ?? undefined,
    currentHost: request.nextUrl.host,
    captureDirectLanding: !existingUtm,
  });

  let nextUtm = mergeUtmAttribution(existingUtm, urlIncoming);
  if (overrideUtm?.lastTouch) {
    nextUtm = mergeUtmAttribution(nextUtm, overrideUtm.lastTouch);
    if (
      overrideUtm.firstTouch &&
      hasUtmSignals(overrideUtm.firstTouch) &&
      !hasUtmSignals(nextUtm?.firstTouch)
    ) {
      nextUtm = {
        ...nextUtm,
        firstTouch: overrideUtm.firstTouch,
      };
    }
  }

  const shouldWriteUtmCookie = Boolean(
    nextUtm && (hasUtmSignals(urlIncoming) || Boolean(overrideUtm) || !existingUtmRaw),
  );

  if (nextUtm && shouldWriteUtmCookie) {
    response.cookies.set(UTM_COOKIE_NAME, serializeUtmCookie(nextUtm), {
      path: "/",
      sameSite: "lax",
      secure: isHttps,
      httpOnly: false,
      maxAge: UTM_COOKIE_MAX_AGE_SECONDS,
    });
    return nextUtm;
  }

  return existingUtm;
}
