import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ACTIVE_COLLEGE_COOKIE_NAME, getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardRouterPage() {
  let supabase;
  let user = null;
  try {
    supabase = await createServerSupabaseClient();
    user = await getSessionUser(supabase);
  } catch {
    redirect("/login");
  }

  if (!user || !supabase) {
    redirect("/login");
  }

  const { data: adminRow } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.userId)
    .maybeSingle();

  if (adminRow) {
    redirect("/platform");
  }

  const cookieStore = await cookies();
  const activeCollegeId = cookieStore.get(ACTIVE_COLLEGE_COOKIE_NAME)?.value;

  if (activeCollegeId) {
    const { data: membership } = await supabase
      .from("memberships")
      .select("role")
      .eq("user_id", user.userId)
      .eq("college_id", activeCollegeId)
      .eq("active", true)
      .limit(1)
      .maybeSingle();

    if (membership?.role === "owner") redirect("/owner");
    if (membership?.role === "teacher") redirect("/teacher");
  }

  redirect("/choose-college");
}
