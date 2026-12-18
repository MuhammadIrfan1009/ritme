-- RITME - 03_policies.sql
-- Jalankan setelah 02_triggers.sql di Supabase SQL Editor.

-- Cabut seluruh hak akses untuk anon; berikan GRANT hanya ke role authenticated
REVOKE ALL ON public.profiles, public.tasks, public.task_subtasks FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.tasks, public.task_subtasks TO authenticated;

-- Aktifkan Row Level Security pada seluruh tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_subtasks ENABLE ROW LEVEL SECURITY;

-- 1. Policies: public.profiles
DROP POLICY IF EXISTS profiles_own ON public.profiles;
CREATE POLICY profiles_own
  ON public.profiles
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- 2. Policies: public.tasks
DROP POLICY IF EXISTS tasks_own ON public.tasks;
CREATE POLICY tasks_own
  ON public.tasks
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 3. Policies: public.task_subtasks
--    Menjamin user_id = auth.uid() DAN task_id merujuk ke tasks milik user yang sama
DROP POLICY IF EXISTS subtasks_own ON public.task_subtasks;
CREATE POLICY subtasks_own
  ON public.task_subtasks
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM public.tasks t
      WHERE t.id = task_id
        AND t.user_id = (SELECT auth.uid())
    )
  );
