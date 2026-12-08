import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logDbQuery } from "@/lib/db";
import { friendlyDbError } from "@/lib/db/errors";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    logDbQuery("academic:GET", { collegeId: ctx.collegeId });

    const [{ data: gradeRows, error: gErr }, { data: subjectRows, error: sErr }] =
      await Promise.all([
        supabase
          .from("grades")
          .select("id, number, name, hidden")
          .eq("college_id", ctx.collegeId)
          .order("number", { ascending: true }),
        supabase
          .from("subjects")
          .select("id, name, hidden")
          .eq("college_id", ctx.collegeId)
          .order("name", { ascending: true }),
      ]);

    if (gErr || sErr) {
      return NextResponse.json(
        { error: gErr?.message || sErr?.message || "Failed to load academic settings." },
        { status: 500 }
      );
    }

    const grades = (gradeRows || []).map((g) => ({
      id: g.id,
      name: g.name,
      order: g.number,
      hidden: g.hidden,
    }));

    const subjects = (subjectRows || []).map((s) => ({
      id: s.id,
      name: s.name,
      hidden: s.hidden,
    }));

    return NextResponse.json({ grades, subjects });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load academic settings." },
      { status: 500 }
    );
  }
}

const AcademicActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("addGrade"),
    name: z.string().min(1, "Grade name is required"),
    order: z.number().int().min(1).max(13).optional(),
  }),
  z.object({
    action: z.literal("renameGrade"),
    id: z.string().uuid(),
    name: z.string().min(1, "Grade name is required"),
  }),
  z.object({
    action: z.literal("toggleGradeHidden"),
    id: z.string().uuid(),
    hidden: z.boolean(),
  }),
  z.object({
    action: z.literal("deleteGrade"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("addSubject"),
    name: z.string().min(1, "Subject name is required"),
  }),
  z.object({
    action: z.literal("renameSubject"),
    id: z.string().uuid(),
    name: z.string().min(1, "Subject name is required"),
  }),
  z.object({
    action: z.literal("toggleSubjectHidden"),
    id: z.string().uuid(),
    hidden: z.boolean(),
  }),
  z.object({
    action: z.literal("deleteSubject"),
    id: z.string().uuid(),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = AcademicActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid academic action." },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    switch (payload.action) {
      case "addGrade": {
        const { data: existing } = await supabase
          .from("grades")
          .select("number")
          .eq("college_id", ctx.collegeId);
        const used = new Set((existing || []).map((g) => g.number));
        let num = payload.order;
        if (!num) {
          for (let i = 1; i <= 13; i++) {
            if (!used.has(i)) {
              num = i;
              break;
            }
          }
        }
        if (!num || num < 1 || num > 13) {
          return NextResponse.json(
            { error: "All grades 1 to 13 already exist." },
            { status: 400 }
          );
        }
        const { error } = await supabase.from("grades").insert({
          college_id: ctx.collegeId,
          number: num,
          name: payload.name.trim(),
          hidden: false,
        });
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "renameGrade": {
        const { error } = await supabase
          .from("grades")
          .update({ name: payload.name.trim() })
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "toggleGradeHidden": {
        const { error } = await supabase
          .from("grades")
          .update({ hidden: payload.hidden })
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "deleteGrade": {
        const { error } = await supabase
          .from("grades")
          .delete()
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: error.code === "23503" ? 409 : 400 });
        break;
      }
      case "addSubject": {
        const { error } = await supabase.from("subjects").insert({
          college_id: ctx.collegeId,
          name: payload.name.trim(),
          hidden: false,
        });
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "renameSubject": {
        const { error } = await supabase
          .from("subjects")
          .update({ name: payload.name.trim() })
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "toggleSubjectHidden": {
        const { error } = await supabase
          .from("subjects")
          .update({ hidden: payload.hidden })
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: 400 });
        break;
      }
      case "deleteSubject": {
        const { error } = await supabase
          .from("subjects")
          .delete()
          .eq("college_id", ctx.collegeId)
          .eq("id", payload.id);
        if (error) return NextResponse.json({ error: friendlyDbError(error) }, { status: error.code === "23503" ? 409 : 400 });
        break;
      }
    }

    return GET();
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update academic settings." },
      { status: 500 }
    );
  }
}
