import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import {
  categoryPath,
  hasCategoryCopy,
} from "@/features/products/lib/category-pages";

// §3.4: cookie-presence redirect only — no DB queries, no token verification,
// no role checks. Real enforcement (including the admin role check) lives in
// Server Components and Server Actions, since a role can't be read here
// without a database call.
export function proxy(request: NextRequest) {
  // /collection is public: it is matched only to move old category links.
  if (request.nextUrl.pathname === "/collection") {
    return redirectCategory(request);
  }

  const sessionCookie = getSessionCookie(request);
  if (sessionCookie) return;

  const loginUrl = new URL("/login", request.url);
  // Without this the sign-in always lands on the homepage, so a deep link to
  // /admin/products/<id> silently loses its destination. Read back through
  // safeRedirectPath on the login page — never trusted as-is.
  //
  // Admin paths keep the pathname only: /admin/orders?q= and
  // /admin/customers?q= carry a customer's phone or email, and /login is a
  // tracked page whose full URL the Meta Pixel reads. Same rule as
  // lib/auth-guard.ts, which only ever passes pathnames.
  const { pathname, search } = request.nextUrl;
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  loginUrl.searchParams.set("redirect", isAdmin ? pathname : pathname + search);
  return NextResponse.redirect(loginUrl);
}

/**
 * Here rather than in next.config redirects(), which always copy the request's
 * query onto the destination. A search, sort or page keeps the old address;
 * tracking params (utm_*, fbclid) travel along.
 */
function redirectCategory(request: NextRequest) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("category") ?? "";
  if (
    !hasCategoryCopy(slug) ||
    ["q", "sort", "page"].some((key) => url.searchParams.has(key))
  ) {
    return NextResponse.next();
  }

  url.pathname = categoryPath(slug);
  url.searchParams.delete("category");
  return NextResponse.redirect(url, 308);
}

// /checkout is deliberately absent: checkout is guest-first. Requiring an
// account there would be fatal, because Better Auth requires email
// verification before sign-in — a new customer literally could not finish an
// order in one sitting.
export const config = {
  matcher: [
    "/account/:path*",
    "/my-orders/:path*",
    "/admin/:path*",
    { source: "/collection", has: [{ type: "query", key: "category" }] },
  ],
};
