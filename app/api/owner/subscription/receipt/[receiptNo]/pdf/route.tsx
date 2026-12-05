import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  fetchPlatformReceiptData,
  renderPlatformReceiptPdf,
} from "@/lib/pdf/platform-receipt";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ receiptNo: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"], { allowLockedOrSuspended: true });
    const { receiptNo } = await params;
    const admin = createAdminSupabaseClient();

    const data = await fetchPlatformReceiptData(admin, receiptNo);
    if (!data || data.collegeId !== ctx.collegeId) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }

    const buffer = await renderPlatformReceiptPdf(data);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${data.receiptNo}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate receipt PDF." }, { status: 500 });
  }
}
