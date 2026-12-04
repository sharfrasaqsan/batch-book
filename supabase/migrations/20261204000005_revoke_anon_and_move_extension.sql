-- ============================================================================
-- Tutorial College Manager - Security Advisor Fixes Part 2
-- Resolves:
--   - 0014_extension_in_public (moves btree_gist out of public -> extensions)
--   - 0028_anon_security_definer_function_executable (revokes PUBLIC & anon EXECUTE)
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;
ALTER EXTENSION btree_gist SET SCHEMA extensions;

DO $$
DECLARE
  fn_sig text;
BEGIN
  FOR fn_sig IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC;', fn_sig);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon;', fn_sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role;', fn_sig);
  END LOOP;
END;
$$;
