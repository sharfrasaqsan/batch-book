import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const schemaSql = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/20261204000001_multitenant_schema.sql"),
  "utf8"
);
const rlsSql = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/20261204000002_rls_policies.sql"),
  "utf8"
);

function extractPublicTables(sql: string): string[] {
  const matches = [...sql.matchAll(/CREATE TABLE public\.([a-z_]+)\s*\(/g)];
  return matches.map((m) => m[1]);
}

function extractRlsEnabledTables(sql: string): Set<string> {
  const matches = [...sql.matchAll(/ALTER TABLE public\.([a-z_]+)\s+ENABLE ROW LEVEL SECURITY;/g)];
  return new Set(matches.map((m) => m[1]));
}

function extractPolicyCounts(sql: string): Map<string, number> {
  const counts = new Map<string, number>();
  const matches = [...sql.matchAll(/CREATE POLICY\s+[a-z0-9_]+\s+ON\s+public\.([a-z_]+)/g)];
  for (const m of matches) {
    const table = m[1];
    counts.set(table, (counts.get(table) || 0) + 1);
  }
  return counts;
}

describe("Supabase Multi-Tenant RLS Policies & Security Definer Audit", () => {
  const tables = extractPublicTables(schemaSql);
  const rlsEnabled = extractRlsEnabledTables(rlsSql);
  const policyCounts = extractPolicyCounts(rlsSql);

  it("enables RLS on EVERY table in public schema and gives every table >= 1 policy", () => {
    assert.ok(tables.length >= 25, `Expected >= 25 tables, found ${tables.length}`);
    for (const tbl of tables) {
      assert.ok(rlsEnabled.has(tbl), `Table public.${tbl} is missing ENABLE ROW LEVEL SECURITY`);
      const count = policyCounts.get(tbl) || 0;
      assert.ok(count >= 1, `Table public.${tbl} has 0 RLS policies`);
    }
  });

  it("defines security definer helpers with fixed search_path and suspended college check", () => {
    for (const fn of ["is_super_admin", "is_member", "is_owner", "my_teacher_id"]) {
      const rx = new RegExp(
        `CREATE OR REPLACE FUNCTION public\\.${fn}[\\s\\S]*?SECURITY DEFINER[\\s\\S]*?SET search_path = public, auth, pg_temp`,
        "m"
      );
      assert.match(rlsSql, rx, `Helper ${fn} must be SECURITY DEFINER with fixed search_path`);
    }
    assert.match(rlsSql, /c\.status = 'active'/, "is_member/my_teacher_id must block suspended colleges");
  });

  it("keeps fee_records, students, and super_admin exclusions strictly enforced", () => {
    // No teacher policy on fee_records or students
    assert.equal(
      rlsSql.match(/ON public\.fee_records[^;]*?teacher/i),
      null,
      "Teachers must never have a policy on fee_records"
    );
    assert.equal(
      rlsSql.match(/CREATE POLICY\s+\S+\s+ON public\.students[^;]*?is_member\([^)]*'teacher'/i),
      null,
      "Teachers must never select students directly"
    );

    // Super admin must NOT have policies on tenant operational tables
    for (const forbidden of [
      "students",
      "student_years",
      "enrolments",
      "fee_records",
      "salary_records",
      "invoices",
      "sessions",
      "slots",
      "classes",
      "teachers",
    ]) {
      const rx = new RegExp(`CREATE POLICY\\s+\\S*super_admin\\S*\\s+ON\\s+public\\.${forbidden}\\b`, "i");
      assert.equal(rlsSql.match(rx), null, `Super admin must not have access to ${forbidden}`);
    }
  });

  it("exposes teacher_class_students view without admission or fee columns and sets up college-assets storage", () => {
    const viewMatch = rlsSql.match(/CREATE OR REPLACE VIEW public\.teacher_class_students AS([\s\S]*?);/);
    assert.ok(viewMatch, "teacher_class_students view must exist");
    assert.equal(viewMatch[1].includes("admission_"), false, "View must exclude admission columns");
    assert.equal(viewMatch[1].includes("fee_records"), false, "View must exclude fee_records");

    assert.match(rlsSql, /INSERT INTO storage\.buckets[\s\S]*?'college-assets'/);
    assert.match(rlsSql, /storage\.foldername\(name\)\)\[1\]/);
  });

  it("prints policy count summary for every public table", () => {
    const summary = tables.map((tbl) => ({
      table: tbl,
      rls_enabled: rlsEnabled.has(tbl),
      policies: policyCounts.get(tbl) || 0,
    }));
    console.table(summary);
    assert.equal(summary.every((r) => r.rls_enabled && r.policies >= 1), true);
  });
});
