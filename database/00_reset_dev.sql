-- ============================================================================
-- PERINGATAN KERAS: KHUSUS PENGEMBANGAN (DEVELOPMENT ONLY)!
-- JANGAN PERNAH MENJALANKAN FILE INI DI DATABASE PRODUKSI.
-- Skrip ini akan MENGHAPUS SELURUH TABEL, TRIGGER, FUNGSI, DAN DATA RITME!
-- ============================================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP TRIGGER IF EXISTS trg_profiles_upd ON public.profiles;
DROP TRIGGER IF EXISTS trg_tasks_upd ON public.tasks;
DROP TRIGGER IF EXISTS trg_subtasks_upd ON public.task_subtasks;
DROP TRIGGER IF EXISTS trg_tasks_completed_at ON public.tasks;

DROP TABLE IF EXISTS public.task_subtasks CASCADE;
DROP TABLE IF EXISTS public.tasks CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP FUNCTION IF EXISTS public.get_task_stats(date);
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.handle_task_completed_at();
DROP FUNCTION IF EXISTS public.set_updated_at();
