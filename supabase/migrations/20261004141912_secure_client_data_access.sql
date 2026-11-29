-- Existing customer rows are preserved. All writes now go through verified server APIs.
BEGIN;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.tickets, public.appointments, public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tickets, public.appointments, public.profiles TO service_role;
DO $policy_cleanup$
DECLARE p record;
BEGIN
 FOR p IN SELECT tablename, policyname FROM pg_policies WHERE schemaname='public' AND tablename IN ('tickets','appointments','profiles') LOOP
  EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,p.tablename);
 END LOOP;
END $policy_cleanup$;
GRANT SELECT ON public.profiles TO authenticated;
CREATE POLICY profiles_read_self ON public.profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
COMMIT;
