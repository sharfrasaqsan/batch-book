export const RESERVED_SUBDOMAINS = new Set([
  "www",
  "app",
  "admin",
  "platform",
  "api",
  "owner",
  "teacher",
  "teachers",
  "student",
  "students",
  "login",
  "auth",
  "mail",
  "smtp",
  "static",
  "cdn",
  "assets",
  "public",
  "docs",
  "help",
  "support",
]);

export function isReservedSubdomain(slug: string): boolean {
  return RESERVED_SUBDOMAINS.has(slug.trim().toLowerCase());
}

function normalizeHost(rawHost: string): string {
  return rawHost.trim().toLowerCase().split(",")[0].trim();
}

export function isRootDomainHost(
  rawHost: string | null | undefined,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN
): boolean {
  if (!rawHost || !rawRootDomain) return false;
  const host = normalizeHost(rawHost);
  const rootDomain = normalizeHost(rawRootDomain);
  if (!host || !rootDomain) return false;
  return host === rootDomain || host === `www.${rootDomain}`;
}

/**
 * Extracts the college subdomain slug from an incoming Host header given
 * NEXT_PUBLIC_ROOT_DOMAIN (e.g. "localhost:3000" or "tms.example.com").
 *
 * Returns null for:
 * - Missing host or missing rootDomain
 * - The root domain itself or "www.<rootDomain>"
 * - Raw IP addresses (e.g. 127.0.0.1) or unrelated preview hosts (e.g. *.vercel.app)
 * - Reserved system subdomains
 */
export function extractCollegeSlugFromHost(
  rawHost: string | null | undefined,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN
): string | null {
  if (!rawHost || !rawRootDomain) return null;

  const host = normalizeHost(rawHost);
  const rootDomain = normalizeHost(rawRootDomain);
  if (!host || !rootDomain) return null;

  if (host === rootDomain || host === `www.${rootDomain}`) {
    return null;
  }

  const suffix = `.${rootDomain}`;
  if (!host.endsWith(suffix)) {
    return null;
  }

  const sub = host.slice(0, -suffix.length);
  // Only allow single-level subdomains matching valid college slug format
  if (!sub || sub.includes(".") || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sub)) {
    return null;
  }

  if (isReservedSubdomain(sub)) {
    return null;
  }

  return sub;
}

/**
 * Builds the public website URL for a college slug using NEXT_PUBLIC_ROOT_DOMAIN.
 * Falls back to `/c/${slug}` if NEXT_PUBLIC_ROOT_DOMAIN is not configured.
 */
export function buildCollegePublicUrl(
  slug: string,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN
): string {
  const cleanSlug = slug.trim().toLowerCase();
  const rootDomain = rawRootDomain ? normalizeHost(rawRootDomain) : "";
  if (!cleanSlug) return "/";
  if (!rootDomain) return `/c/${cleanSlug}`;

  const isLocal = rootDomain.startsWith("localhost") || rootDomain.startsWith("127.0.0.1");
  const protocol = isLocal ? "http:" : "https:";
  return `${protocol}//${cleanSlug}.${rootDomain}`;
}
