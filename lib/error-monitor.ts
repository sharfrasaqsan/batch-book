import { createAdminSupabaseClient } from "@/lib/supabase/server";

export interface ReportServerErrorInput {
  source: string;
  error: unknown;
  context?: Record<string, unknown>;
}

/**
 * Lightweight server-side error logger: persists to `server_error_logs` and
 * optionally forwards to `ERROR_WEBHOOK_URL` when configured. Never throws.
 */
export async function reportServerError({
  source,
  error,
  context = {},
}: ReportServerErrorInput): Promise<void> {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown error";
  const stack = error instanceof Error ? error.stack || null : null;

  console.error(`[${source}]`, message);

  try {
    const admin = createAdminSupabaseClient();
    await admin.from("server_error_logs").insert({
      source,
      message: message.slice(0, 1000),
      stack: stack ? stack.slice(0, 4000) : null,
      context,
    });
  } catch {
    // Never throw from error monitor
  }

  const webhookUrl = (process.env.ERROR_WEBHOOK_URL || "").trim();
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          message,
          context,
          timestamp: new Date().toISOString(),
        }),
      });
    } catch {
      // Ignore webhook delivery failures
    }
  }
}
