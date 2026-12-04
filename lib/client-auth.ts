"use client";

import { createBrowserSupabaseClient } from "@/lib/supabase/client";

/**
 * Signs out of both Supabase browser session and server cookies,
 * then navigates cleanly to /login.
 */
export async function performSignOut(router?: {
  replace: (url: string) => void;
}): Promise<void> {
  const supabase = createBrowserSupabaseClient();
  const [logoutResult] = await Promise.allSettled([
    fetch("/api/auth/logout", { method: "POST" }),
    supabase.auth.signOut(),
  ]);

  const serverCleared =
    logoutResult.status === "fulfilled" && logoutResult.value.ok;

  if (router && serverCleared) {
    router.replace("/login");
    setTimeout(() => {
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }, 800);
  } else {
    window.location.replace("/login");
  }
}
