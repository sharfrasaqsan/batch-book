import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkClash } from "../../lib/clash.ts";
import { getSalaryStatus, calculateSalaryAmount, formatInvoiceNumber } from "../../lib/salary.ts";
import { generateReceiptNo } from "../../lib/fees.ts";

const rootDir = process.cwd();
const rpcMigrationPath = path.join(rootDir, "supabase", "migrations", "20261204000003_rpc_functions.sql");
const pgTapRpcPath = path.join(rootDir, "supabase", "tests", "rpc_functions.sql");
const parityPath = path.join(rootDir, "tests", "fixtures", "ts-sql-parity-cases.json");

const rpcSql = fs.readFileSync(rpcMigrationPath, "utf8");
const pgTapSql = fs.readFileSync(pgTapRpcPath, "utf8");
const parity = JSON.parse(fs.readFileSync(parityPath, "utf8"));

describe("Step E Postgres RPC Functions & TS-SQL Parity", () => {
  it("defines all 8 required Postgres RPC functions with SECURITY DEFINER, fixed search_path, and role checks", () => {
    const requiredFunctions = [
      "create_slot",
      "update_slot",
      "create_makeup_session",
      "next_counter",
      "mark_session",
      "approve_correction",
      "generate_fee_records",
      "recalculate_salary",
      "pay_teacher",
      "start_next_year",
      "check_schedule_clash",
    ];

    for (const fn of requiredFunctions) {
      const fnRegex = new RegExp(
        `CREATE OR REPLACE FUNCTION public\\.${fn}\\([\\s\\S]*?SECURITY DEFINER[\\s\\S]*?SET search_path = public, auth, pg_temp`,
        "m"
      );
      assert.match(rpcSql, fnRegex, `Function ${fn} must be SECURITY DEFINER with fixed search_path`);
    }
  });

  it("enforces per-college pg_advisory_xact_lock on create_slot, update_slot, and create_makeup_session", () => {
    for (const fn of ["create_slot", "update_slot", "create_makeup_session"]) {
      const block = rpcSql.split(`CREATE OR REPLACE FUNCTION public.${fn}`)[1]?.split("$$;")[0] ?? "";
      assert.match(block, /pg_advisory_xact_lock\(hashtext\('schedule:' \|\| p_college_id::text\)\)/, `${fn} must take per-college advisory lock`);
    }
  });

  it("update_slot regenerates only future scheduled sessions", () => {
    const block = rpcSql.split("CREATE OR REPLACE FUNCTION public.update_slot")[1]?.split("$$;")[0] ?? "";
    assert.match(block, /DELETE FROM public\.sessions[\s\S]*status = 'scheduled'[\s\S]*session_date >= v_today/);
  });

  it("recalculate_salary skips write when nothing changed", () => {
    const block = rpcSql.split("CREATE OR REPLACE FUNCTION public.recalculate_salary")[1]?.split("$$;")[0] ?? "";
    assert.match(block, /IF FOUND[\s\S]*v_existing\.student_count = v_student_count[\s\S]*v_existing\.amount = v_amount[\s\S]*RETURN v_existing;/);
  });

  it("TS checkClash matches the shared parity test table", () => {
    for (const c of parity.clashCases) {
      const res = checkClash(c.candidate, c.existing);
      assert.equal(res.hasClash, c.expectedHasClash, `Clash parity failed for ${c.name}`);
      if (c.expectedMessageIncludes) {
        assert.ok(
          res.message?.includes(c.expectedMessageIncludes),
          `Expected message for ${c.name} to include "${c.expectedMessageIncludes}", got "${res.message}"`
        );
      }
    }
  });

  it("TS salary & counter helpers match the shared parity test table", () => {
    for (const s of parity.salaryCases) {
      const status = getSalaryStatus(s.held, s.required, s.isPaid);
      assert.equal(status, s.expectedTsStatus, `Salary status mismatch for ${s.name}`);
      const amount = calculateSalaryAmount(s.feeTeacherShares.map((v: number) => ({ teacherShare: v })));
      assert.equal(amount, s.expectedAmount, `Salary amount mismatch for ${s.name}`);
    }

    for (const cnt of parity.counterCases) {
      if (cnt.kind === "SAL") {
        assert.equal(formatInvoiceNumber(cnt.scope.slice(0, 4), cnt.scope.slice(5, 7), cnt.seq), cnt.expected);
      } else {
        assert.equal(generateReceiptNo(cnt.kind, cnt.scope, cnt.seq), cnt.expected);
      }
    }
  });

  it("pgTAP suite covers all 8 RPC functions and parity cases", () => {
    for (const fn of [
      "create_slot",
      "check_schedule_clash",
      "next_counter",
      "generate_fee_records",
      "recalculate_salary",
      "pay_teacher",
      "approve_correction",
      "start_next_year",
    ]) {
      assert.ok(pgTapSql.includes(fn), `pgTAP suite must test ${fn}`);
    }
  });
});
