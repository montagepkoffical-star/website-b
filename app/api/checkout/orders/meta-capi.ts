import {
  UTM_COOKIE_NAME,
  hasUtmSignals,
  mergeUtmStates,
  parseUtmCookie,
  sanitizeUtmAttributionState,
  type UtmAttributionState,
} from "@/lib/meta/utm";

function cookie(request: Request, name: string, maxEncodedLen = 220) {
  const part = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${name}=`));
  const raw = part?.slice(name.length + 1);
  if (!raw || raw.length > maxEncodedLen) return undefined;
  try {
    const decoded = decodeURIComponent(raw);
    return decoded.length <= maxEncodedLen ? decoded : undefined;
  } catch {
    return raw.length <= maxEncodedLen ? raw : undefined;
  }
}

const fbParamPattern = /^fb\.\d+\.\d+\.[A-Za-z0-9_.-]{1,180}$/;
const externalIdPattern = /^[A-Za-z0-9_-]{8,120}$/;

type Click = {
  fbclid?: unknown;
  capturedAt?: unknown;
  fbc?: unknown;
  fbp?: unknown;
  externalId?: unknown;
};

export function orderUtmContext(request: Request, rawClientUtm?: unknown): UtmAttributionState | undefined {
  const nowMs = Date.now();
  const fromCookie = parseUtmCookie(cookie(request, UTM_COOKIE_NAME, 3500), nowMs);
  const fromClient = sanitizeUtmAttributionState(rawClientUtm, nowMs);

  const merged = mergeUtmStates(fromCookie, fromClient, nowMs);
  if (!merged) return undefined;
  if (JSON.stringify(merged).length <= 8000) return merged;

  const lastOnly: UtmAttributionState = {
    lastTouch: merged.lastTouch ?? merged.firstTouch,
    updatedAt: merged.updatedAt,
  };
  return JSON.stringify(lastOnly).length <= 8000 ? lastOnly : undefined;
}

export function orderMetaContext(
  request: Request,
  click?: Click,
  utm?: UtmAttributionState,
) {
  const fbclid = typeof click?.fbclid === "string" && /^[A-Za-z0-9_-]{1,180}$/.test(click.fbclid)
    ? click.fbclid : undefined;
  const capturedAt = typeof click?.capturedAt === "number" && Number.isSafeInteger(click.capturedAt)
    && click.capturedAt <= Date.now() && click.capturedAt > Date.now() - 90 * 86400000
    ? click.capturedAt : undefined;
  const clientFbc = typeof click?.fbc === "string" && fbParamPattern.test(click.fbc) ? click.fbc : undefined;
  const clientFbp = typeof click?.fbp === "string" && fbParamPattern.test(click.fbp) ? click.fbp : undefined;
  const clientExternalId = typeof click?.externalId === "string" && externalIdPattern.test(click.externalId)
    ? click.externalId : undefined;
  const cookieExternalId = cookie(request, "mpk_ext_id");
  const externalId = clientExternalId || (cookieExternalId && externalIdPattern.test(cookieExternalId) ? cookieExternalId : undefined);
  const fbp = cookie(request, "_fbp") || clientFbp;
  const fbc = cookie(request, "_fbc") || clientFbc || (fbclid && capturedAt ? `fb.1.${capturedAt}.${fbclid}` : undefined);

  const base = {
    userAgent: request.headers.get("user-agent")?.slice(0, 500) || undefined,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || undefined,
    fbp,
    fbc,
    fbclid,
    externalId,
    sourceUrl: new URL("/checkout", process.env.SITE_URL || request.url).toString(),
  };

  if (!utm?.lastTouch && !utm?.firstTouch) {
    return base;
  }

  const withUtm = {
    ...base,
    utm: {
      lastTouch: utm.lastTouch,
      ...(utm.firstTouch && hasUtmSignals(utm.firstTouch) ? { firstTouch: utm.firstTouch } : {}),
    },
  };

  // Keep meta_context strictly below the 4096-byte DB check limit.
  if (JSON.stringify(withUtm).length <= 3800) {
    return withUtm;
  }

  const compactWithUtm = {
    ...base,
    utm: {
      lastTouch: utm.lastTouch,
    },
  };
  if (JSON.stringify(compactWithUtm).length <= 3950) {
    return compactWithUtm;
  }

  return base;
}
