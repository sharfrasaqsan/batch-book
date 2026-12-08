import { NextResponse, type NextRequest } from "next/server";
import { createMiddlewareSupabaseClient } from "@/lib/supabase/server";
import { extractCollegeSlugFromHost, isRootDomainHost } from "@/lib/tenant-domain";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const collegeSlug = extractCollegeSlugFromHost(host);

  const requestHeaders = new Headers(request.headers);
  if (collegeSlug) {
    requestHeaders.set("x-college-slug", collegeSlug);
  } else {
    requestHeaders.delete("x-college-slug");
  }

  // Platform super-admin routes are only accessible on the root domain
  if (collegeSlug && pathname.startsWith("/platform")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // When NEXT_PUBLIC_ROOT_DOMAIN is configured, college owner/teacher portals must be
  // accessed via their college subdomain rather than the main root domain.
  if (
    !collegeSlug &&
    isRootDomainHost(host) &&
    (pathname.startsWith("/owner") ||
      pathname.startsWith("/teacher") ||
      pathname === "/choose-college")
  ) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Rewrite root path on a college subdomain (e.g. smartacademy.localhost:3000/) to /c/[slug]
  if (collegeSlug && pathname === "/") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/c/${collegeSlug}`;
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const isProtected =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/owner") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/platform") ||
    pathname.startsWith("/choose-college") ||
    pathname.startsWith("/design");

  if (!isProtected && pathname !== "/login") {
    return response;
  }

  const supabase = createMiddlewareSupabaseClient(request, response);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" && user) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/",
    "/dashboard",
    "/owner/:path*",
    "/teacher/:path*",
    "/platform/:path*",
    "/choose-college",
    "/design",
    "/login",
  ],
};
