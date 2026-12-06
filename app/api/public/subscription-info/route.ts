import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getPlatformBankDetails } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = createAdminSupabaseClient();
    const { data: settings } = await admin
      .from("platform_settings")
      .select("business_name, phone, email, bank_details")
      .eq("id", 1)
      .maybeSingle();

    return NextResponse.json(
      {
        businessName: settings?.business_name || "Tutorial College Manager",
        phone: settings?.phone || "",
        email: settings?.email || "",
        bankDetails: getPlatformBankDetails(settings?.bank_details),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        businessName: "Tutorial College Manager",
        phone: "",
        email: "",
        bankDetails: getPlatformBankDetails(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}

