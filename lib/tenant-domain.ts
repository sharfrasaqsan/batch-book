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
  const first = rawHost.trim().toLowerCase().split(",")[0].trim();
  return first.replace(/^https?:\/\//, "").split("/")[0].trim();
}

function hostFromUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "";
  try {
    return new URL(rawUrl.trim()).host.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Resolves the root domain from NEXT_PUBLIC_ROOT_DOMAIN, falling back to the
 * host of NEXT_PUBLIC_SITE_URL, or an optional currentHost (stripped of `www.`).
 */
export function resolveRootDomain(
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN,
  currentHost?: string | null
): string {
  const explicit = rawRootDomain ? normalizeHost(rawRootDomain) : "";
  if (explicit) return explicit;

  const fromSiteUrl = hostFromUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (fromSiteUrl) return fromSiteUrl.replace(/^www\./, "");

  if (currentHost) {
    const clean = normalizeHost(currentHost).replace(/^www\./, "");
    if (clean) return clean;
  }

  return "";
}

export function isRootDomainHost(
  rawHost: string | null | undefined,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN
): boolean {
  if (!rawHost) return false;
  const host = normalizeHost(rawHost);
  const rootDomain = resolveRootDomain(rawRootDomain);
  if (!host || !rootDomain) return false;
  return host === rootDomain || host === `www.${rootDomain}`;
}

/**
 * Extracts the college subdomain slug from an incoming Host header given
 * NEXT_PUBLIC_ROOT_DOMAIN (or NEXT_PUBLIC_SITE_URL, or `<slug>.localhost[:port]`).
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
  if (!rawHost || rawRootDomain === "") return null;

  const host = normalizeHost(rawHost);
  if (!host) return null;

  let rootDomain = resolveRootDomain(rawRootDomain);
  if (!rootDomain) {
    const localMatch = host.match(/^[a-z0-9]+(?:-[a-z0-9]+)*\.(localhost(?::\d+)?)$/);
    if (localMatch) {
      rootDomain = localMatch[1];
    }
  }
  if (!rootDomain) return null;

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
 * Builds the public website subdomain URL for a college slug, e.g.
 * `https://<slug>.<sitename>` (or `http://<slug>.localhost:3000` in dev).
 */
export function buildCollegePublicUrl(
  slug: string,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN,
  currentHost?: string | null
): string {
  const cleanSlug = slug.trim().toLowerCase();
  const rootDomain = resolveRootDomain(rawRootDomain, currentHost);
  if (!cleanSlug) return "/";
  if (!rootDomain || rootDomain.endsWith(".vercel.app")) return `/c/${cleanSlug}`;

  const isLocal = rootDomain.startsWith("localhost") || rootDomain.startsWith("127.0.0.1");
  const protocol = isLocal ? "http:" : "https:";
  return `${protocol}//${cleanSlug}.${rootDomain}`;
}

/**
 * Builds a URL on the main root domain (e.g. `/login` from a college subdomain).
 */
export function buildRootAppUrl(
  path: string,
  rawRootDomain: string | null | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN
): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const rootDomain = resolveRootDomain(rawRootDomain);
  if (!rootDomain) return cleanPath;
  const isLocal = rootDomain.startsWith("localhost") || rootDomain.startsWith("127.0.0.1");
  const protocol = isLocal ? "http:" : "https:";
  return `${protocol}//${rootDomain}${cleanPath}`;
}
