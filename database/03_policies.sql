-- RITME - 03_policies.sql
-- Jalankan setelah 02_triggers.sql di Supabase SQL Editor.

-- Aktifkan Row Level Security pada seluruh tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_subtasks ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- 1. Policies: public.profiles
-- =====================================================================
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- =====================================================================
-- 2. Policies: public.tasks
-- =====================================================================
DROP POLICY IF EXISTS tasks_select_own ON public.tasks;
CREATE POLICY tasks_select_own
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS tasks_insert_own ON public.tasks;
CREATE POLICY tasks_insert_own
  ON public.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS tasks_update_own ON public.tasks;
CREATE POLICY tasks_update_own
  ON public.tasks
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS tasks_delete_own ON public.tasks;
CREATE POLICY tasks_delete_own
  ON public.tasks
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- =====================================================================
-- 3. Policies: public.task_subtasks
--    Menjamin user_id = auth.uid() DAN task_id merujuk ke tasks milik user yang sama
-- =====================================================================
DROP POLICY IF EXISTS task_subtasks_select_own ON public.task_subtasks;
CREATE POLICY task_subtasks_select_own
  ON public.task_subtasks
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS task_subtasks_insert_own ON public.task_subtasks;
CREATE POLICY task_subtasks_insert_own
  ON public.task_subtasks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM public.tasks t
      WHERE t.id = task_id
        AND t.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS task_subtasks_update_own ON public.task_subtasks;
CREATE POLICY task_subtasks_update_own
  ON public.task_subtasks
  FOR UPDATE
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

DROP POLICY IF EXISTS task_subtasks_delete_own ON public.task_subtasks;
CREATE POLICY task_subtasks_delete_own
  ON public.task_subtasks
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
