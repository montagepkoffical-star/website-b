import type { NextRequest, NextResponse } from "next/server";

export const META_EXTERNAL_ID_COOKIE = "mpk_ext_id";
export const META_FBP_COOKIE = "_fbp";
export const META_FBC_COOKIE = "_fbc";

export const EXTERNAL_ID_MAX_AGE_SECONDS = 365 * 24 * 60 * 60; // 1 year
export const FB_COOKIE_MAX_AGE_SECONDS = 90 * 24 * 60 * 60; // 90 days

export const FBCLID_PATTERN = /^[A-Za-z0-9_-]{1,180}$/;
export const FB_COOKIE_PATTERN = /^fb\.\d+\.\d+\.[A-Za-z0-9_.-]{1,180}$/;
export const EXTERNAL_ID_PATTERN = /^[A-Za-z0-9_-]{8,120}$/;

function randomNumericId(): string {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  const combined = (BigInt(bytes[0]) << BigInt(32)) | BigInt(bytes[1]);
  return combined.toString().slice(0, 16).padStart(10, "0");
}

export function generateExternalId(): string {
  return `mpk_${crypto.randomUUID().replace(/-/g, "")}`;
}

export function generateFbp(nowMs = Date.now()): string {
  return `fb.1.${nowMs}.${randomNumericId()}`;
}

export function buildFbc(fbclid: string, nowMs = Date.now()): string {
  return `fb.1.${nowMs}.${fbclid}`;
}

export type AttributionCookiePlan = {
  externalId: string;
  fbp: string;
  fbc?: string;
};

export function resolveAttributionCookies(input: {
  existingExternalId?: string;
  existingFbp?: string;
  existingFbc?: string;
  fbclid?: string | null;
  preferredExternalId?: string;
  nowMs?: number;
}): AttributionCookiePlan {
  const nowMs = input.nowMs ?? Date.now();

  const validExistingExt =
    input.existingExternalId && EXTERNAL_ID_PATTERN.test(input.existingExternalId)
      ? input.existingExternalId
      : undefined;
  const validPreferredExt =
    input.preferredExternalId && EXTERNAL_ID_PATTERN.test(input.preferredExternalId)
      ? input.preferredExternalId
      : undefined;
  const externalId = validExistingExt ?? validPreferredExt ?? generateExternalId();

  const fbp =
    input.existingFbp && FB_COOKIE_PATTERN.test(input.existingFbp)
      ? input.existingFbp
      : generateFbp(nowMs);

  const validFbclid =
    input.fbclid && FBCLID_PATTERN.test(input.fbclid) ? input.fbclid : undefined;
  const validExistingFbc =
    input.existingFbc && FB_COOKIE_PATTERN.test(input.existingFbc)
      ? input.existingFbc
      : undefined;

  let fbc = validExistingFbc;
  if (validFbclid && (!validExistingFbc || !validExistingFbc.endsWith(`.${validFbclid}`))) {
    fbc = buildFbc(validFbclid, nowMs);
  }

  return { externalId, fbp, fbc };
}

export function applyAttributionCookies(
  request: NextRequest,
  response: NextResponse,
  overrides?: { fbclid?: string | null; externalId?: string | null },
) {
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const plan = resolveAttributionCookies({
    existingExternalId: request.cookies.get(META_EXTERNAL_ID_COOKIE)?.value,
    existingFbp: request.cookies.get(META_FBP_COOKIE)?.value,
    existingFbc: request.cookies.get(META_FBC_COOKIE)?.value,
    fbclid: overrides?.fbclid ?? request.nextUrl.searchParams.get("fbclid"),
    preferredExternalId: overrides?.externalId ?? undefined,
  });

  // Note: httpOnly MUST stay false for _fbp/_fbc/mpk_ext_id so Meta's browser Pixel
  // (fbevents.js) can read them and deduplicate against Server CAPI events.
  // Because they are issued via HTTP Set-Cookie headers over HTTPS, Safari ITP treats
  // them as server-issued first-party cookies rather than 7-day JS document.cookie.
  const baseOptions = {
    path: "/",
    sameSite: "lax" as const,
    secure: isHttps,
    httpOnly: false,
  };

  response.cookies.set(META_EXTERNAL_ID_COOKIE, plan.externalId, {
    ...baseOptions,
    maxAge: EXTERNAL_ID_MAX_AGE_SECONDS,
  });
  response.cookies.set(META_FBP_COOKIE, plan.fbp, {
    ...baseOptions,
    maxAge: FB_COOKIE_MAX_AGE_SECONDS,
  });
  if (plan.fbc) {
    response.cookies.set(META_FBC_COOKIE, plan.fbc, {
      ...baseOptions,
      maxAge: FB_COOKIE_MAX_AGE_SECONDS,
    });
  }

  return plan;
}
