function cookie(request: Request, name: string) {
  const part = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${name}=`));
  const raw = part?.slice(name.length + 1);
  if (!raw || raw.length > 220) return undefined;
  try {
    const decoded = decodeURIComponent(raw);
    return decoded.length <= 200 ? decoded : undefined;
  } catch {
    return raw.length <= 200 ? raw : undefined;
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

export function orderMetaContext(request: Request, click?: Click) {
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

  return {
    userAgent: request.headers.get("user-agent")?.slice(0, 500) || undefined,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || undefined,
    fbp,
    fbc,
    fbclid,
    externalId,
    sourceUrl: new URL("/checkout", process.env.SITE_URL || request.url).toString(),
  };
}
