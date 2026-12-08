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
