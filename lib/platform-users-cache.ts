import type { SupabaseClient } from "@supabase/supabase-js";

export interface PlatformUserSummary {
  email: string;
  name: string;
}

const TTL_MS = 15 * 1000;
let cachedMap: Map<string, PlatformUserSummary> | null = null;
let cachedAt = 0;
let inFlight: Promise<Map<string, PlatformUserSummary>> | null = null;

/**
 * Short-TTL + in-flight deduplicated lookup for auth users across concurrent
 * Super Admin dashboard/API requests.
 */
export async function getPlatformUserMap(
  admin: SupabaseClient
): Promise<Map<string, PlatformUserSummary>> {
  const now = Date.now();
  if (cachedMap && now - cachedAt < TTL_MS) {
    return cachedMap;
  }
  if (inFlight) {
    return inFlight;
  }

  inFlight = (async () => {
    try {
      const { data: usersList } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const map = new Map<string, PlatformUserSummary>();
      for (const u of usersList?.users || []) {
        map.set(u.id, {
          email: u.email || "",
          name: (u.user_metadata?.full_name as string) || u.email || "",
        });
      }
      cachedMap = map;
      cachedAt = Date.now();
      return map;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

export function invalidatePlatformUserMap() {
  cachedMap = null;
  cachedAt = 0;
}
