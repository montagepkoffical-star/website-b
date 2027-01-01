"use client";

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
} from "@/lib/meta/utm";

export const META_PIXEL_ID = "879231076673243";
const CLICK_STORAGE_KEY = "meta-click-v1";
const UTM_STORAGE_KEY = UTM_COOKIE_NAME;
const EXTERNAL_ID_KEY = "mpk_ext_id";
const NINETY_DAYS_MS = 90 * 86_400_000;
const FBCLID_PATTERN = /^[A-Za-z0-9_-]{1,180}$/;
const FBP_FBC_PATTERN = /^fb\.\d+\.\d+\.[A-Za-z0-9_.-]{1,180}$/;
const EXTERNAL_ID_PATTERN = /^[A-Za-z0-9_-]{8,120}$/;

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return undefined;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return match.slice(name.length + 1);
  }
}

function writeCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

export function getOrCreateExternalId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    // Prefer server-issued HTTP cookie first so Safari/iOS and server logs share one ID.
    const fromCookie = readCookie(EXTERNAL_ID_KEY);
    const fromStorage = window.localStorage.getItem(EXTERNAL_ID_KEY);
    const existing =
      (fromCookie && EXTERNAL_ID_PATTERN.test(fromCookie) ? fromCookie : undefined) ??
      (fromStorage && EXTERNAL_ID_PATTERN.test(fromStorage) ? fromStorage : undefined);

    if (existing) {
      window.localStorage.setItem(EXTERNAL_ID_KEY, existing);
      if (!fromCookie) writeCookie(EXTERNAL_ID_KEY, existing, 365 * 86400);
      return existing;
    }

    const created = `mpk_${crypto.randomUUID().replace(/-/g, "")}`;
    window.localStorage.setItem(EXTERNAL_ID_KEY, created);
    writeCookie(EXTERNAL_ID_KEY, created, 365 * 86400);
    return created;
  } catch {
    return undefined;
  }
}

export function captureFbclidFromUrl(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const fbclid = new URLSearchParams(window.location.search).get("fbclid");
  if (!fbclid || !FBCLID_PATTERN.test(fbclid)) return undefined;
  const now = Date.now();
  const payload = JSON.stringify({ fbclid, capturedAt: now });
  try {
    window.localStorage.setItem(CLICK_STORAGE_KEY, payload);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  try {
    window.sessionStorage.setItem(CLICK_STORAGE_KEY, payload);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  const existingFbc = readCookie("_fbc");
  if (!existingFbc || !existingFbc.endsWith(`.${fbclid}`)) {
    writeCookie("_fbc", `fb.1.${now}.${fbclid}`, 90 * 86400);
  }
  return fbclid;
}

export function readUtmAttribution(): UtmAttributionState | undefined {
  if (typeof window === "undefined") return undefined;
  const nowMs = Date.now();
  let fromStorage: UtmAttributionState | undefined;
  try {
    const raw =
      window.localStorage.getItem(UTM_STORAGE_KEY) ||
      window.sessionStorage.getItem(UTM_STORAGE_KEY) ||
      "";
    if (raw) {
      fromStorage = sanitizeUtmAttributionState(JSON.parse(raw), nowMs);
    }
  } catch {
    // Ignore malformed storage payload.
  }

  const fromCookie = parseUtmCookie(readCookie(UTM_COOKIE_NAME), nowMs);
  if (fromStorage && fromCookie) {
    // Merge cookie into storage so server-captured initial landing UTMs and client UTMs stay unified.
    const merged = mergeUtmAttribution(fromCookie, fromStorage.lastTouch, nowMs);
    if (
      fromStorage.firstTouch &&
      hasUtmSignals(fromStorage.firstTouch) &&
      !hasUtmSignals(merged?.firstTouch)
    ) {
      return { ...merged, firstTouch: fromStorage.firstTouch };
    }
    return merged;
  }
  return fromStorage ?? fromCookie;
}

export function captureUtmFromUrl(): {
  state?: UtmAttributionState;
  hasNewUtm: boolean;
} {
  if (typeof window === "undefined") return { hasNewUtm: false };
  const nowMs = Date.now();
  const existing = readUtmAttribution();
  const incoming = extractUtmTouchFromSearch(window.location.search, {
    pathname: window.location.pathname,
    referrer: document.referrer || undefined,
    currentHost: window.location.host,
    nowMs,
    captureDirectLanding: !existing,
  });

  const merged = mergeUtmAttribution(existing, incoming, nowMs);
  if (!merged) return { hasNewUtm: false };

  const serialized = JSON.stringify(merged);
  try {
    window.localStorage.setItem(UTM_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  try {
    window.sessionStorage.setItem(UTM_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  writeCookie(UTM_COOKIE_NAME, serializeUtmCookie(merged), UTM_COOKIE_MAX_AGE_SECONDS);

  return {
    state: merged,
    hasNewUtm: hasUtmSignals(incoming),
  };
}

/**
 * Ensures first-party attribution cookies are upgraded to HTTP Set-Cookie headers
 * when arriving via client-side navigation or if cookies were absent on initial render.
 */
export function syncAttributionCookiesViaHttp(
  fbclid?: string,
  utm?: { state?: UtmAttributionState; hasNewUtm: boolean },
) {
  if (typeof window === "undefined") return;
  const hasExt = Boolean(readCookie(EXTERNAL_ID_KEY));
  const hasFbp = Boolean(readCookie("_fbp"));
  const existingFbc = readCookie("_fbc");
  const hasUtmCookie = Boolean(readCookie(UTM_COOKIE_NAME));
  const needsFbcUpgrade = Boolean(fbclid && (!existingFbc || !existingFbc.endsWith(`.${fbclid}`)));
  const needsUtmSync = Boolean(utm?.state && (utm.hasNewUtm || !hasUtmCookie));
  if (hasExt && hasFbp && !needsFbcUpgrade && !needsUtmSync) return;

  const externalId = getOrCreateExternalId();
  void fetch("/api/attribution", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fbclid: fbclid ?? null,
      externalId: externalId ?? null,
      utm: utm?.state ?? null,
    }),
    keepalive: true,
    cache: "no-store",
  }).catch(() => undefined);
}

export function readMetaClickContext(): {
  fbclid?: string;
  capturedAt?: number;
  fbc?: string;
  fbp?: string;
  externalId?: string;
} {
  if (typeof window === "undefined") return {};
  let fbclid: string | undefined;
  let capturedAt: number | undefined;
  try {
    const raw =
      window.localStorage.getItem(CLICK_STORAGE_KEY) ||
      window.sessionStorage.getItem(CLICK_STORAGE_KEY) ||
      "null";
    const parsed = JSON.parse(raw) as { fbclid?: unknown; capturedAt?: unknown } | null;
    if (
      parsed &&
      typeof parsed.fbclid === "string" &&
      FBCLID_PATTERN.test(parsed.fbclid) &&
      typeof parsed.capturedAt === "number" &&
      Number.isSafeInteger(parsed.capturedAt) &&
      parsed.capturedAt <= Date.now() &&
      parsed.capturedAt > Date.now() - NINETY_DAYS_MS
    ) {
      fbclid = parsed.fbclid;
      capturedAt = parsed.capturedAt;
    }
  } catch {
    // Ignore malformed click payload.
  }
  const cookieFbc = readCookie("_fbc");
  const cookieFbp = readCookie("_fbp");
  const fbc =
    cookieFbc && FBP_FBC_PATTERN.test(cookieFbc)
      ? cookieFbc
      : fbclid && capturedAt
        ? `fb.1.${capturedAt}.${fbclid}`
        : undefined;
  const fbp = cookieFbp && FBP_FBC_PATTERN.test(cookieFbp) ? cookieFbp : undefined;
  const externalId = getOrCreateExternalId();
  return { fbclid, capturedAt, fbc, fbp, externalId };
}

export function normalizeCountryCode(country: string): string {
  const cleaned = country.trim().toLowerCase().replace(/[^a-z]/g, "");
  if (!cleaned || cleaned === "pakistan" || cleaned === "pk" || cleaned === "pak") return "pk";
  return cleaned.slice(0, 2);
}

export function applyPixelAdvancedMatching(customer: {
  email?: string;
  phone?: string;
  fullName?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  country?: string;
}) {
  if (typeof window === "undefined" || !window.fbq) return;
  const parts = (customer.fullName || "").trim().split(/\s+/).filter(Boolean);
  const fn = parts[0]?.toLowerCase();
  const ln = parts.length > 1 ? parts.slice(1).join(" ").toLowerCase() : undefined;
  const ph = (customer.phone || "").replace(/\D/g, "");
  const em = (customer.email || "").trim().toLowerCase();
  const ct = (customer.city || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const st = (customer.province || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const zp = (customer.postalCode || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const country = normalizeCountryCode(customer.country || "Pakistan");
  const externalId = getOrCreateExternalId();

  const advancedMatching: Record<string, string> = {};
  if (em) advancedMatching.em = em;
  if (ph) advancedMatching.ph = ph;
  if (fn) advancedMatching.fn = fn;
  if (ln) advancedMatching.ln = ln;
  if (ct) advancedMatching.ct = ct;
  if (st) advancedMatching.st = st;
  if (zp) advancedMatching.zp = zp;
  if (country) advancedMatching.country = country;
  if (externalId) advancedMatching.external_id = externalId;

  if (Object.keys(advancedMatching).length > 0) {
    window.fbq("init", META_PIXEL_ID, advancedMatching);
  }
}
