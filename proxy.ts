import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { applyAttributionCookies } from "./lib/meta/cookies";
import { applyUtmCookie } from "./lib/meta/utm-cookies";
import { updateAdminSession } from "./lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    return updateAdminSession(request);
  }

  const needsCustomerSession = pathname.startsWith("/account") || pathname.startsWith("/auth") || pathname.startsWith("/products/") || pathname.startsWith("/checkout") || pathname.startsWith("/api/reviews") || pathname.startsWith("/api/feedback") || pathname.startsWith("/api/checkout");
  const response = needsCustomerSession ? await updateAdminSession(request) : NextResponse.next();

  // Only issue/refresh HTTP attribution cookies on real storefront document GET navigations.
  const isPrefetch =
    request.headers.has("next-router-prefetch") ||
    request.headers.get("purpose") === "prefetch" ||
    request.headers.get("sec-purpose") === "prefetch";

  if (
    request.method === "GET" &&
    !isPrefetch &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/_next")
  ) {
    applyAttributionCookies(request, response);
    applyUtmCookie(request, response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|css|js|otf|woff2?|map)$).*)",
  ],
};
