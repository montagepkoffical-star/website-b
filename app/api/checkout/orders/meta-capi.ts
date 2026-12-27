function cookie(request: Request, name: string) {
  const part = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${name}=`));
  const value = part?.slice(name.length + 1);
  return value && value.length <= 200 ? value : undefined;
}

type Click = { fbclid?: unknown; capturedAt?: unknown };
export function orderMetaContext(request: Request, click?: Click) {
  const fbclid = typeof click?.fbclid === "string" && /^[A-Za-z0-9_-]{1,180}$/.test(click.fbclid)
    ? click.fbclid : undefined;
  const capturedAt = typeof click?.capturedAt === "number" && Number.isSafeInteger(click.capturedAt)
    && click.capturedAt <= Date.now() && click.capturedAt > Date.now() - 90 * 86400000
    ? click.capturedAt : undefined;
  return {
    userAgent: request.headers.get("user-agent")?.slice(0, 500) || undefined,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || undefined,
    fbp: cookie(request, "_fbp"),
    fbc: cookie(request, "_fbc") || (fbclid && capturedAt ? `fb.1.${capturedAt}.${fbclid}` : undefined),
    fbclid,
    sourceUrl: new URL("/checkout", process.env.SITE_URL || request.url).toString(),
  };
}
