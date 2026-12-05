import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { DEFAULT_BANK_DETAILS } from "@/content/pricing";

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
        bankDetails: settings?.bank_details?.trim() || DEFAULT_BANK_DETAILS,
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
        bankDetails: DEFAULT_BANK_DETAILS,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}

