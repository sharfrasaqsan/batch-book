import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { runDailyCron } from "@/lib/cron-daily";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: NextRequest): { ok: boolean; status: number; error?: string } {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return { ok: false, status: 500, error: "Server misconfiguration: CRON_SECRET is not set." };
  }

  const authHeader = request.headers.get("authorization") || "";
  const expectedHeader = `Bearer ${expectedSecret}`;
  const authBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");

  const valid =
    authBuf.length === expectedBuf.length && timingSafeEqual(authBuf, expectedBuf);

  if (!valid) {
    return { ok: false, status: 401, error: "Unauthorized. Invalid or missing cron secret." };
  }

  return { ok: true, status: 200 };
}

async function handleDailyCron(request: NextRequest) {
  const auth = isAuthorizedCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const adminClient = createAdminSupabaseClient();
    const results = await runDailyCron({ adminClient });

    try {
      const logRows = results
        .filter((r) => r.collegeId)
        .map((r) => ({
          college_id: r.collegeId,
          who: "system:cron",
          action: "cron_daily_run",
          after: {
            status: r.status,
            lockedSessions: r.lockedSessions,
            generatedFees: r.generatedFees,
            remindersSent: r.remindersSent,
            error: r.error ?? null,
          },
        }));
      if (logRows.length > 0) {
        await adminClient.from("audit_log").insert(logRows);
      }
    } catch {
      // Cron telemetry write should not fail the cron response
    }

    const failedCount = results.filter((r) => r.status === "error").length;
    return NextResponse.json({
      ok: true,
      processedColleges: results.length,
      failedColleges: failedCount,
      results,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Cron execution failed." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleDailyCron(request);
}

export async function POST(request: NextRequest) {
  return handleDailyCron(request);
}
