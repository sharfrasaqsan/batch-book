import { redirect } from "next/navigation";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { PlatformCollegesClient } from "@/components/platform/PlatformCollegesClient";

export const dynamic = "force-dynamic";

export default async function PlatformPage() {
  let admin;
  try {
    admin = await requireSuperAdmin();
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/login?from=/platform");
    }
    redirect("/choose-college");
  }

  return <PlatformCollegesClient adminEmail={admin.email} />;
}
