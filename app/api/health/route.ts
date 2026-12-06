import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { reportServerError } from "@/lib/error-monitor";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createAdminSupabaseClient();
    const { error } = await supabase.from("plans").select("id").limit(1);
    if (error) {
      await reportServerError({
        source: "api/health",
        error: error.message,
      });
      return NextResponse.json(
        {
          status: "error",
          db: "error",
          app: "Tutorial College Manager",
          timestamp: new Date().toISOString(),
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: "ok",
      db: "ok",
      app: "Tutorial College Manager",
      timezone: "Asia/Colombo",
      currency: "LKR",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    await reportServerError({
      source: "api/health",
      error: err,
    });
    return NextResponse.json(
      {
        status: "error",
        db: "error",
        app: "Tutorial College Manager",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
