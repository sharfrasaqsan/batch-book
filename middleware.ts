import { NextResponse, type NextRequest } from "next/server";
import { createMiddlewareSupabaseClient } from "@/lib/supabase/server";
import {
  buildCollegePublicUrl,
  extractCollegeSlugFromHost,
  isRootDomainHost,
} from "@/lib/tenant-domain";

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

  // Redirect direct /c/[slug] requests on the main domain to the <slug>.<sitename> subdomain
  if (!collegeSlug && pathname.startsWith("/c/")) {
    const parts = pathname.slice(3).split("/");
    const slug = parts[0]?.trim().toLowerCase();
    const restPath = parts.slice(1).join("/");
    if (slug) {
      const subdomainUrl = buildCollegePublicUrl(slug, undefined, host);
      if (subdomainUrl.startsWith("http://") || subdomainUrl.startsWith("https://")) {
        const target = restPath ? `${subdomainUrl}/${restPath}` : subdomainUrl;
        return NextResponse.redirect(target, 308);
      }
    }
  }

  // Rewrite public college site pages on a college subdomain to /c/[slug]/...
  const publicCollegePaths = new Set(["/", "/timetable", "/classes", "/teachers", "/contact"]);
  if (collegeSlug && publicCollegePaths.has(pathname)) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = pathname === "/" ? `/c/${collegeSlug}` : `/c/${collegeSlug}${pathname}`;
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
    "/timetable",
    "/classes",
    "/teachers",
    "/contact",
    "/c/:path*",
    "/dashboard",
    "/owner/:path*",
    "/teacher/:path*",
    "/platform/:path*",
    "/choose-college",
    "/design",
    "/login",
  ],
};
