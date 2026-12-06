import { NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export type MessageStage = "new" | "in_progress" | "resolved" | "won" | "lost";

const VALID_STAGES = new Set<MessageStage>([
  "new",
  "in_progress",
  "resolved",
  "won",
  "lost",
]);

function isOpenStage(stage: MessageStage): boolean {
  return stage === "new" || stage === "in_progress";
}

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();

    const [{ data: msgLogs, error }, { data: stageLogs }] = await Promise.all([
      admin
        .from("audit_log")
        .select("id, who, action, after, at")
        .in("action", ["platform_demo_request", "platform_contact_message"])
        .order("at", { ascending: false })
        .limit(150),
      admin
        .from("audit_log")
        .select("action, after, at")
        .in("action", ["platform_message_stage", "platform_message_resolved"])
        .order("at", { ascending: false })
        .limit(500),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const stageMap = new Map<string, { stage: MessageStage; updatedAt: string }>();
    for (const r of stageLogs || []) {
      const after = (r.after || {}) as Record<string, any>;
      const mid = after.message_id;
      if (typeof mid !== "string" || stageMap.has(mid)) continue;
      const stage: MessageStage =
        r.action === "platform_message_resolved"
          ? "resolved"
          : VALID_STAGES.has(after.stage)
          ? (after.stage as MessageStage)
          : "new";
      stageMap.set(mid, { stage, updatedAt: r.at });
    }

    const messages = (msgLogs || []).map((m) => {
      const after = (m.after || {}) as Record<string, any>;
      const st = stageMap.get(m.id);
      const kind = m.action === "platform_demo_request" ? ("demo" as const) : ("contact" as const);
      let stage: MessageStage = st ? st.stage : "new";
      // Backward-compatibility: legacy resolved demo requests map to "won"
      if (kind === "demo" && stage === "resolved") {
        stage = "won";
      }
      return {
        id: m.id,
        kind,
        stage,
        name: String(after.name || ""),
        contact: String(after.contact || m.who || ""),
        collegeName: String(after.college_name || ""),
        studentCount: String(after.student_count || ""),
        subject: String(
          after.subject || (kind === "demo" ? "Demo Request" : "Contact Message")
        ),
        message: String(after.message || after.note || ""),
        createdAt: m.at,
        resolvedAt: !isOpenStage(stage) ? st?.updatedAt || m.at : null,
      };
    });

    const openDemoCount = messages.filter((m) => m.kind === "demo" && isOpenStage(m.stage)).length;
    const openContactCount = messages.filter(
      (m) => m.kind === "contact" && isOpenStage(m.stage)
    ).length;

    return NextResponse.json({
      messages,
      openCount: openDemoCount + openContactCount,
      openDemoCount,
      openContactCount,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
  }
}
