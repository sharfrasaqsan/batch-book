import { createAdminSupabaseClient } from "./supabase/server.ts";

export interface AuditLogInput {
  collegeId: string;
  who: string;
  action: string;
  before?: unknown;
  after?: unknown;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  const admin = createAdminSupabaseClient();
  await admin.from("audit_log").insert({
    college_id: input.collegeId,
    who: input.who,
    action: input.action,
    before: input.before ?? null,
    after: input.after ?? null,
  });
}
