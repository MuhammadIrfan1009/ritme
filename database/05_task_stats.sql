-- RITME - 05_task_stats.sql
-- Jalankan setelah 04_task_sort.sql di Supabase SQL Editor.
-- Idempoten: aman dijalankan ulang.

CREATE OR REPLACE FUNCTION public.get_task_stats(p_today date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT pg_catalog.jsonb_build_object(
    'total', count(*),
    'by_status', pg_catalog.jsonb_build_object(
      'pending', count(*) FILTER (WHERE status = 'pending'),
      'in_progress', count(*) FILTER (WHERE status = 'in_progress'),
      'completed', count(*) FILTER (WHERE status = 'completed')
    ),
    'by_category', pg_catalog.jsonb_build_object(
      'akademik', count(*) FILTER (WHERE category = 'akademik'),
      'pekerjaan', count(*) FILTER (WHERE category = 'pekerjaan'),
      'personal', count(*) FILTER (WHERE category = 'personal'),
      'lainnya', count(*) FILTER (WHERE category = 'lainnya')
    ),
    'overdue', count(*) FILTER (WHERE due_date < p_today AND status <> 'completed'),
    'due_today', count(*) FILTER (WHERE due_date = p_today AND status <> 'completed'),
    'progress_percent', CASE
      WHEN count(*) = 0 THEN 0
      ELSE pg_catalog.round(
        100.0 * count(*) FILTER (WHERE status = 'completed') / count(*)
      )::integer
    END
  )
  FROM public.tasks;
$$;

REVOKE ALL ON FUNCTION public.get_task_stats(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_task_stats(date) TO authenticated;
