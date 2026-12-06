import { redirect } from "next/navigation";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { PlatformOverviewClient } from "@/components/platform/PlatformOverviewClient";

export const dynamic = "force-dynamic";

export default async function PlatformOverviewPage() {
  let admin;
  try {
    admin = await requireSuperAdmin();
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/login?from=/platform");
    }
    redirect("/choose-college");
  }

  return <PlatformOverviewClient adminEmail={admin.email} />;
}
