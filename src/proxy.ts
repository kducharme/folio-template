import { NextResponse, type NextRequest } from "next/server";

import { ADMIN_COOKIE, SESSION_COOKIE, verifyAdmin, verifySession } from "@/lib/auth/token";

/* The gate. Every page and API route needs a signed visitor session, except
   the ways in: personal links, the Request Access page and sign-in. /admin
   has its own password and cookie, separate from the visitor's, so the designer can
   open it without signing in as a visitor. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  /* Personal links (/i/<slug>, and /for/<slug> from before), a sign-in page
     addressed to one person; the Request Access page; and /login, reachable
     but linked from nowhere public. */
  if (
    pathname === "/login" ||
    pathname === "/request-access" ||
    pathname === "/setup" ||
    pathname === "/demo" ||
    pathname.startsWith("/i/") ||
    pathname.startsWith("/for/")
  ) {
    return NextResponse.next();
  }
  /* Scheduled jobs carry their own secret (CRON_SECRET), checked in the route,
     and the machine API its bearer token (REPORT_API_TOKEN, lib/machine-api). */
  if (pathname.startsWith("/api/cron/") || pathname === "/api/evals" || pathname.startsWith("/api/agent/")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();
    if (await verifyAdmin(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();
    if (pathname.startsWith("/api/")) return new NextResponse("Unauthorized", { status: 401 });
    const login = new URL("/admin/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  if (await verifySession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  /* The bare domain without a session is the Request Access page (same
     URL, nothing to say there's anything behind it). */
  if (pathname === "/") return NextResponse.rewrite(new URL("/request-access", request.url));
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    /* Everything except Next internals and static files in /public. */
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:jpe?g|png|svg|webp|gif|ico|woff2?)$).*)",
  ],
};
