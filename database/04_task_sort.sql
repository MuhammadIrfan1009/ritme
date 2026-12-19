-- RITME - 04_task_sort.sql
-- Jalankan setelah 03_policies.sql di Supabase SQL Editor.
-- Idempoten: aman dijalankan ulang.

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS priority_rank smallint
  GENERATED ALWAYS AS (
    CASE priority
      WHEN 'high' THEN 3
      WHEN 'medium' THEN 2
      ELSE 1
    END
  ) STORED;

CREATE INDEX IF NOT EXISTS tasks_user_priority_idx
  ON public.tasks (user_id, priority_rank);
