export const UTM_COOKIE_NAME = "mpk_utm_v1";
export const UTM_TTL_MS = 90 * 86_400_000;
export const UTM_COOKIE_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;
const MAX_COOKIE_CHARS = 2800;

export type UtmTouch = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  utmPlacement?: string;
  adCampaignId?: string;
  adsetId?: string;
  adId?: string;
  landingPath?: string;
  referrerHost?: string;
  capturedAt?: number;
};

export type UtmAttributionState = {
  firstTouch?: UtmTouch;
  lastTouch?: UtmTouch;
  updatedAt?: number;
};

export function sanitizeUtmValue(value: unknown, maxLen = 180): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, maxLen);
}

export function sanitizeLandingPath(value: unknown): string | undefined {
  const cleaned = sanitizeUtmValue(value, 240);
  if (!cleaned) return undefined;
  if (cleaned.startsWith("/")) return cleaned;
  try {
    const parsed = new URL(cleaned);
    return `${parsed.pathname}`.slice(0, 240) || "/";
  } catch {
    return undefined;
  }
}

export function extractReferrerHost(referrer: unknown, currentHost?: string): string | undefined {
  if (typeof referrer !== "string") return undefined;
  const trimmed = referrer.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const selfHost = currentHost?.toLowerCase().replace(/^www\./, "");
    if (!host || (selfHost && host === selfHost)) return undefined;
    return host.slice(0, 150);
  } catch {
    return undefined;
  }
}

export function hasUtmSignals(touch?: UtmTouch | null): boolean {
  if (!touch) return false;
  return Boolean(
    touch.utmSource ||
      touch.utmMedium ||
      touch.utmCampaign ||
      touch.utmContent ||
      touch.utmTerm ||
      touch.utmPlacement ||
      touch.adCampaignId ||
      touch.adsetId ||
      touch.adId,
  );
}

export function sanitizeUtmTouch(raw: unknown, nowMs = Date.now()): UtmTouch | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const capturedAt =
    typeof obj.capturedAt === "number" &&
    Number.isSafeInteger(obj.capturedAt) &&
    obj.capturedAt <= nowMs + 60_000 &&
    obj.capturedAt > nowMs - UTM_TTL_MS
      ? obj.capturedAt
      : undefined;

  const touch: UtmTouch = {
    utmSource: sanitizeUtmValue(obj.utmSource ?? obj.utm_source),
    utmMedium: sanitizeUtmValue(obj.utmMedium ?? obj.utm_medium),
    utmCampaign: sanitizeUtmValue(obj.utmCampaign ?? obj.utm_campaign),
    utmContent: sanitizeUtmValue(obj.utmContent ?? obj.utm_content),
    utmTerm: sanitizeUtmValue(obj.utmTerm ?? obj.utm_term),
    utmPlacement: sanitizeUtmValue(
      obj.utmPlacement ?? obj.utm_placement ?? obj.placement ?? obj.site_source_name,
    ),
    adCampaignId: sanitizeUtmValue(obj.adCampaignId ?? obj.campaign_id ?? obj.utm_id, 120),
    adsetId: sanitizeUtmValue(obj.adsetId ?? obj.adset_id, 120),
    adId: sanitizeUtmValue(obj.adId ?? obj.ad_id, 120),
    landingPath: sanitizeLandingPath(obj.landingPath ?? obj.landing_path),
    referrerHost: sanitizeUtmValue(obj.referrerHost ?? obj.referrer_host, 150),
    capturedAt,
  };

  for (const key of Object.keys(touch) as (keyof UtmTouch)[]) {
    if (touch[key] === undefined) delete touch[key];
  }

  if (!hasUtmSignals(touch) && !touch.landingPath && !touch.referrerHost) {
    return undefined;
  }
  return touch;
}

export function extractUtmTouchFromSearch(
  search: string | URLSearchParams,
  opts?: {
    pathname?: string;
    referrer?: string;
    currentHost?: string;
    nowMs?: number;
    captureDirectLanding?: boolean;
  },
): UtmTouch | undefined {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const nowMs = opts?.nowMs ?? Date.now();

  const rawTouch: Record<string, unknown> = {
    utmSource: params.get("utm_source"),
    utmMedium: params.get("utm_medium"),
    utmCampaign: params.get("utm_campaign"),
    utmContent: params.get("utm_content"),
    utmTerm: params.get("utm_term"),
    utmPlacement:
      params.get("utm_placement") ?? params.get("placement") ?? params.get("site_source_name"),
    adCampaignId: params.get("campaign_id") ?? params.get("utm_id"),
    adsetId: params.get("adset_id"),
    adId: params.get("ad_id"),
    landingPath: opts?.pathname,
    referrerHost: extractReferrerHost(opts?.referrer, opts?.currentHost),
    capturedAt: nowMs,
  };

  const touch = sanitizeUtmTouch(rawTouch, nowMs);
  if (!touch) return undefined;

  const hasCampaign = hasUtmSignals(touch);
  const hasFbclid = Boolean(params.get("fbclid"));
  if (!hasCampaign && !hasFbclid && !touch.referrerHost && !opts?.captureDirectLanding) {
    return undefined;
  }

  return touch;
}

function isFreshTouch(touch: UtmTouch | undefined, nowMs: number): touch is UtmTouch {
  if (!touch) return false;
  if (touch.capturedAt === undefined) return true;
  return touch.capturedAt <= nowMs + 60_000 && touch.capturedAt > nowMs - UTM_TTL_MS;
}

export function mergeUtmAttribution(
  existing: UtmAttributionState | undefined,
  incoming: UtmTouch | undefined,
  nowMs = Date.now(),
): UtmAttributionState | undefined {
  const existingFirst = isFreshTouch(existing?.firstTouch, nowMs) ? existing?.firstTouch : undefined;
  const existingLast = isFreshTouch(existing?.lastTouch, nowMs) ? existing?.lastTouch : undefined;

  if (!incoming) {
    if (!existingFirst && !existingLast) return undefined;
    return {
      firstTouch: existingFirst ?? existingLast,
      lastTouch: existingLast ?? existingFirst,
      updatedAt: existing?.updatedAt ?? nowMs,
    };
  }

  const incomingHasUtm = hasUtmSignals(incoming);
  const existingHasUtm = hasUtmSignals(existingLast) || hasUtmSignals(existingFirst);

  if (incomingHasUtm) {
    // Preserve the earliest UTM touch (or earliest landing if none) as firstTouch,
    // and update lastTouch to the latest ad click.
    const firstTouch =
      existingFirst && hasUtmSignals(existingFirst)
        ? existingFirst
        : {
            ...incoming,
            landingPath: existingFirst?.landingPath ?? incoming.landingPath,
            referrerHost: existingFirst?.referrerHost ?? incoming.referrerHost,
          };
    return {
      firstTouch,
      lastTouch: incoming,
      updatedAt: nowMs,
    };
  }

  // Incoming visit has no UTM tags (e.g. navigating to /checkout or direct return):
  // NEVER overwrite existing UTM attribution with non-UTM pageviews.
  if (existingHasUtm) {
    return {
      firstTouch: existingFirst ?? existingLast,
      lastTouch: existingLast ?? existingFirst,
      updatedAt: existing?.updatedAt ?? nowMs,
    };
  }

  // Neither existing nor incoming has UTMs: keep earliest landing/referrer context.
  const baseTouch = existingFirst ?? existingLast ?? incoming;
  return {
    firstTouch: baseTouch,
    lastTouch: existingLast ?? baseTouch,
    updatedAt: existing?.updatedAt ?? nowMs,
  };
}

function sameTouchSignals(a?: UtmTouch | null, b?: UtmTouch | null): boolean {
  if (!a || !b) return false;
  return (
    a.utmSource === b.utmSource &&
    a.utmMedium === b.utmMedium &&
    a.utmCampaign === b.utmCampaign &&
    a.utmContent === b.utmContent &&
    a.utmTerm === b.utmTerm &&
    a.utmPlacement === b.utmPlacement &&
    a.adCampaignId === b.adCampaignId &&
    a.adsetId === b.adsetId &&
    a.adId === b.adId &&
    a.landingPath === b.landingPath &&
    a.referrerHost === b.referrerHost &&
    a.capturedAt === b.capturedAt
  );
}

/**
 * Merges two persisted UtmAttributionState snapshots (e.g. cookie vs localStorage/client)
 * in chronological order using `capturedAt`, ensuring an older snapshot never overwrites a newer one.
 */
export function mergeUtmStates(
  primary: UtmAttributionState | undefined,
  secondary: UtmAttributionState | undefined,
  nowMs = Date.now(),
): UtmAttributionState | undefined {
  const candidates: { touch: UtmTouch; rank: number }[] = [];
  const push = (t: UtmTouch | undefined, rank: number) => {
    if (isFreshTouch(t, nowMs)) candidates.push({ touch: t, rank });
  };
  push(primary?.firstTouch, 0);
  push(primary?.lastTouch, 0);
  push(secondary?.firstTouch, 1);
  push(secondary?.lastTouch, 1);

  if (candidates.length === 0) return undefined;

  const utmCandidates = candidates.filter((c) => hasUtmSignals(c.touch));
  if (utmCandidates.length > 0) {
    const asc = [...utmCandidates].sort(
      (a, b) => (a.touch.capturedAt ?? 0) - (b.touch.capturedAt ?? 0) || a.rank - b.rank,
    );
    const earliestUtm = asc[0].touch;
    const latestUtm = [...utmCandidates].sort(
      (a, b) => (b.touch.capturedAt ?? 0) - (a.touch.capturedAt ?? 0) || a.rank - b.rank,
    )[0].touch;

    const earliestNonUtm = [...candidates]
      .filter((c) => !hasUtmSignals(c.touch))
      .sort((a, b) => (a.touch.capturedAt ?? 0) - (b.touch.capturedAt ?? 0) || a.rank - b.rank)[0]
      ?.touch;

    const firstTouch: UtmTouch = {
      ...earliestUtm,
      landingPath: earliestUtm.landingPath ?? earliestNonUtm?.landingPath,
      referrerHost: earliestUtm.referrerHost ?? earliestNonUtm?.referrerHost,
    };

    return {
      firstTouch,
      lastTouch: latestUtm,
      updatedAt: Math.max(primary?.updatedAt ?? 0, secondary?.updatedAt ?? 0, nowMs),
    };
  }

  const asc = [...candidates].sort(
    (a, b) => (a.touch.capturedAt ?? 0) - (b.touch.capturedAt ?? 0) || a.rank - b.rank,
  );
  return {
    firstTouch: asc[0].touch,
    lastTouch: asc[asc.length - 1].touch,
    updatedAt: Math.max(primary?.updatedAt ?? 0, secondary?.updatedAt ?? 0, nowMs),
  };
}

export function sanitizeUtmAttributionState(
  raw: unknown,
  nowMs = Date.now(),
): UtmAttributionState | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const firstTouch = sanitizeUtmTouch(obj.firstTouch ?? obj.first_touch, nowMs);
  const lastTouch = sanitizeUtmTouch(obj.lastTouch ?? obj.last_touch, nowMs);
  if (!firstTouch && !lastTouch) {
    // Support passing a flat UtmTouch directly
    const flat = sanitizeUtmTouch(raw, nowMs);
    if (!flat) return undefined;
    return { firstTouch: flat, lastTouch: flat, updatedAt: flat.capturedAt ?? nowMs };
  }
  const updatedAt =
    typeof obj.updatedAt === "number" && Number.isSafeInteger(obj.updatedAt) ? obj.updatedAt : nowMs;
  return {
    firstTouch: firstTouch ?? lastTouch,
    lastTouch: lastTouch ?? firstTouch,
    updatedAt,
  };
}

export function serializeUtmCookie(state: UtmAttributionState): string {
  // When firstTouch and lastTouch are identical, store only lastTouch to avoid doubling cookie size;
  // parseUtmCookie / sanitizeUtmAttributionState automatically restores firstTouch = lastTouch.
  const deduplicated: UtmAttributionState = sameTouchSignals(state.firstTouch, state.lastTouch)
    ? { lastTouch: state.lastTouch ?? state.firstTouch, updatedAt: state.updatedAt }
    : state;

  const full = JSON.stringify(deduplicated);
  if (encodeURIComponent(full).length <= MAX_COOKIE_CHARS) {
    return full;
  }
  // Drop redundant firstTouch if oversized to stay well under 4KB cookie size limits.
  const compact: UtmAttributionState = {
    lastTouch: state.lastTouch ?? state.firstTouch,
    updatedAt: state.updatedAt,
  };
  const compactJson = JSON.stringify(compact);
  if (encodeURIComponent(compactJson).length <= MAX_COOKIE_CHARS) {
    return compactJson;
  }
  const minimal: UtmAttributionState = {
    lastTouch: {
      utmSource: compact.lastTouch?.utmSource?.slice(0, 80),
      utmMedium: compact.lastTouch?.utmMedium?.slice(0, 80),
      utmCampaign: compact.lastTouch?.utmCampaign?.slice(0, 100),
      utmContent: compact.lastTouch?.utmContent?.slice(0, 100),
      utmTerm: compact.lastTouch?.utmTerm?.slice(0, 100),
      utmPlacement: compact.lastTouch?.utmPlacement?.slice(0, 80),
      adCampaignId: compact.lastTouch?.adCampaignId?.slice(0, 60),
      adsetId: compact.lastTouch?.adsetId?.slice(0, 60),
      adId: compact.lastTouch?.adId?.slice(0, 60),
      capturedAt: compact.lastTouch?.capturedAt,
    },
  };
  return JSON.stringify(minimal);
}

export function parseUtmCookie(raw: string | undefined, nowMs = Date.now()): UtmAttributionState | undefined {
  if (!raw || raw.length > 4096) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeUtmAttributionState(parsed, nowMs);
  } catch {
    return undefined;
  }
}

const PLACEMENT_LABELS: Record<string, string> = {
  ig: "Instagram",
  fb: "Facebook",
  msg: "Messenger",
  an: "Audience Network",
  instagram_reels: "Instagram Reels",
  instagram_stories: "Instagram Stories",
  instagram_feed: "Instagram Feed",
  instagram_explore: "Instagram Explore",
  facebook_mobile_feed: "Facebook Mobile Feed",
  facebook_desktop_feed: "Facebook Desktop Feed",
  facebook_reels: "Facebook Reels",
  facebook_stories: "Facebook Stories",
  facebook_instream_video: "Facebook In-Stream Video",
  facebook_marketplace: "Facebook Marketplace",
};

export function formatUtmPlacement(raw?: string | null): string {
  if (!raw) return "Unknown";
  const trimmed = raw.trim();
  if (!trimmed) return "Unknown";
  const normalized = trimmed.toLowerCase().replace(/[\s-]+/g, "_");
  if (PLACEMENT_LABELS[normalized]) return PLACEMENT_LABELS[normalized];
  return trimmed.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export type OrderUtmRecordInput = {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  utm_placement?: string | null;
  ad_campaign_id?: string | null;
  adset_id?: string | null;
  ad_id?: string | null;
  landing_path?: string | null;
  referrer_host?: string | null;
  utm_data?: unknown;
  meta_context?: unknown;
};

export type ResolvedOrderUtm = {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  utmPlacement: string | null;
  adCampaignId: string | null;
  adsetId: string | null;
  adId: string | null;
  landingPath: string | null;
  referrerHost: string | null;
  firstTouch: UtmTouch | null;
  lastTouch: UtmTouch | null;
  hasDifferentFirstTouch: boolean;
  hasUtm: boolean;
  hasMetaClick: boolean;
  sourceLabel: string;
  sourceBucket: "meta_utm" | "other_utm" | "meta_no_utm" | "referral" | "direct";
};

function isMetaReferrer(host?: string | null): boolean {
  if (!host) return false;
  const h = host.toLowerCase();
  return (
    h === "facebook.com" ||
    h.endsWith(".facebook.com") ||
    h === "instagram.com" ||
    h.endsWith(".instagram.com") ||
    h === "fb.com" ||
    h === "fb.me"
  );
}

function isMetaUtmSource(source?: string | null): boolean {
  if (!source) return false;
  const s = source.trim().toLowerCase();
  return s === "meta" || s === "facebook" || s === "fb" || s === "instagram" || s === "ig" || s === "messenger";
}

export function resolveOrderUtmView(order: OrderUtmRecordInput): ResolvedOrderUtm {
  const metaCtx =
    order.meta_context && typeof order.meta_context === "object" && !Array.isArray(order.meta_context)
      ? (order.meta_context as Record<string, unknown>)
      : undefined;

  const fromUtmData = sanitizeUtmAttributionState(order.utm_data, Date.now());
  const fromMetaCtx = metaCtx?.utm ? sanitizeUtmAttributionState(metaCtx.utm, Date.now()) : undefined;
  const state = fromUtmData ?? fromMetaCtx;
  const last = state?.lastTouch ?? null;
  const first = state?.firstTouch ?? null;

  const utmSource = sanitizeUtmValue(order.utm_source) ?? last?.utmSource ?? null;
  const utmMedium = sanitizeUtmValue(order.utm_medium) ?? last?.utmMedium ?? null;
  const utmCampaign = sanitizeUtmValue(order.utm_campaign) ?? last?.utmCampaign ?? null;
  const utmContent = sanitizeUtmValue(order.utm_content) ?? last?.utmContent ?? null;
  const utmTerm = sanitizeUtmValue(order.utm_term) ?? last?.utmTerm ?? null;
  const utmPlacement = sanitizeUtmValue(order.utm_placement) ?? last?.utmPlacement ?? null;
  const adCampaignId = sanitizeUtmValue(order.ad_campaign_id, 120) ?? last?.adCampaignId ?? null;
  const adsetId = sanitizeUtmValue(order.adset_id, 120) ?? last?.adsetId ?? null;
  const adId = sanitizeUtmValue(order.ad_id, 120) ?? last?.adId ?? null;
  const landingPath = sanitizeLandingPath(order.landing_path) ?? last?.landingPath ?? null;
  const referrerHost = sanitizeUtmValue(order.referrer_host, 150) ?? last?.referrerHost ?? null;

  const hasMetaClick = Boolean(
    (typeof metaCtx?.fbclid === "string" && metaCtx.fbclid) ||
      (typeof metaCtx?.fbc === "string" && metaCtx.fbc),
  );
  const hasUtm = Boolean(
    utmSource ||
      utmMedium ||
      utmCampaign ||
      utmContent ||
      utmTerm ||
      utmPlacement ||
      adCampaignId ||
      adsetId ||
      adId,
  );

  let sourceBucket: ResolvedOrderUtm["sourceBucket"] = "direct";
  let sourceLabel = "Direct / Organic";

  if (utmSource) {
    sourceBucket = isMetaUtmSource(utmSource) ? "meta_utm" : "other_utm";
    sourceLabel = utmSource;
  } else if (hasUtm) {
    sourceBucket = hasMetaClick || isMetaReferrer(referrerHost) || adCampaignId || adId ? "meta_utm" : "other_utm";
    sourceLabel = sourceBucket === "meta_utm" ? "Meta Ads" : "Tagged Campaign";
  } else if (hasMetaClick || isMetaReferrer(referrerHost)) {
    sourceBucket = "meta_no_utm";
    sourceLabel = "Meta (no UTM)";
  } else if (referrerHost) {
    sourceBucket = "referral";
    sourceLabel = referrerHost;
  }

  const hasDifferentFirstTouch = Boolean(
    first &&
      last &&
      hasUtmSignals(first) &&
      (first.utmCampaign !== last.utmCampaign ||
        first.utmSource !== last.utmSource ||
        first.utmContent !== last.utmContent ||
        first.utmTerm !== last.utmTerm ||
        first.utmPlacement !== last.utmPlacement ||
        first.adCampaignId !== last.adCampaignId ||
        first.adsetId !== last.adsetId ||
        first.adId !== last.adId),
  );

  return {
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    utmPlacement,
    adCampaignId,
    adsetId,
    adId,
    landingPath,
    referrerHost,
    firstTouch: first,
    lastTouch: last,
    hasDifferentFirstTouch,
    hasUtm,
    hasMetaClick,
    sourceLabel,
    sourceBucket,
  };
}
