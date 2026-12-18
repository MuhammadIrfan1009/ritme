-- RITME - rls_test.sql
-- Skenario uji manual isolasi data dua user (RLS) & trigger di Supabase SQL Editor.
-- Seluruh skenario berjalan di dalam transaksi BEGIN ... ROLLBACK sehingga tidak meninggalkan data uji.

BEGIN;

DO $$
DECLARE
  v_user_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_b uuid := '22222222-2222-2222-2222-222222222222';
  v_task_a uuid;
  v_subtask_a uuid;
  v_count integer;
  v_completed_at timestamptz;
  v_display_name text;
BEGIN
  -- 1. Simulasikan pendaftaran dua user di auth.users (dijalankan sebagai role SQL Editor / postgres)
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_user_a, 'alice@example.com', '{"display_name": "Alice"}'::jsonb),
    (v_user_b, 'bob@example.com', '{}'::jsonb);

  -- Verifikasi trigger on_auth_user_created membuat profiles secara otomatis
  SELECT display_name INTO v_display_name FROM public.profiles WHERE id = v_user_a;
  IF v_display_name <> 'Alice' THEN
    RAISE NOTICE 'GAGAL: profile Alice tidak terbuat sesuai metadata (dapat: %)', v_display_name;
    RAISE EXCEPTION 'GAGAL: profile Alice tidak terbuat sesuai metadata (dapat: %)', v_display_name;
  END IF;

  SELECT display_name INTO v_display_name FROM public.profiles WHERE id = v_user_b;
  IF v_display_name <> 'bob' THEN
    RAISE NOTICE 'GAGAL: profile Bob fallback email tidak sesuai (dapat: %)', v_display_name;
    RAISE EXCEPTION 'GAGAL: profile Bob fallback email tidak sesuai (dapat: %)', v_display_name;
  END IF;
  RAISE NOTICE 'LULUS: 1. Trigger auth.users -> profiles berhasil untuk User A dan User B.';

  -- 2. Beralih ke sesi User A (authenticated)
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.tasks (user_id, title, category, due_date)
  VALUES (v_user_a, 'Tugas Rahasia Alice', 'pekerjaan', CURRENT_DATE)
  RETURNING id INTO v_task_a;

  INSERT INTO public.task_subtasks (task_id, user_id, title, is_done)
  VALUES (v_task_a, v_user_a, 'Subtask 1 Alice', false)
  RETURNING id INTO v_subtask_a;

  -- Uji trigger completed_at saat status -> 'completed' lalu kembali ke 'pending'
  UPDATE public.tasks SET status = 'completed' WHERE id = v_task_a;
  SELECT completed_at INTO v_completed_at FROM public.tasks WHERE id = v_task_a;
  IF v_completed_at IS NULL THEN
    RAISE NOTICE 'GAGAL: completed_at tidak terisi saat status menjadi completed';
    RAISE EXCEPTION 'GAGAL: completed_at tidak terisi saat status menjadi completed';
  END IF;

  UPDATE public.tasks SET status = 'pending' WHERE id = v_task_a;
  SELECT completed_at INTO v_completed_at FROM public.tasks WHERE id = v_task_a;
  IF v_completed_at IS NOT NULL THEN
    RAISE NOTICE 'GAGAL: completed_at tidak dikosongkan saat status kembali dari completed';
    RAISE EXCEPTION 'GAGAL: completed_at tidak dikosongkan saat status kembali dari completed';
  END IF;
  RAISE NOTICE 'LULUS: 2. User A dapat membuat task/subtask dan trigger completed_at bekerja.';

  -- 3. Beralih ke sesi User B (authenticated)
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- User B tidak boleh melihat data User A
  SELECT count(*) INTO v_count FROM public.tasks WHERE id = v_task_a;
  IF v_count <> 0 THEN
    RAISE NOTICE 'GAGAL: isolasi SELECT tasks (User B melihat % baris milik User A)', v_count;
    RAISE EXCEPTION 'GAGAL: isolasi SELECT tasks (User B melihat % baris milik User A)', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.task_subtasks WHERE id = v_subtask_a;
  IF v_count <> 0 THEN
    RAISE NOTICE 'GAGAL: isolasi SELECT task_subtasks (User B melihat % baris milik User A)', v_count;
    RAISE EXCEPTION 'GAGAL: isolasi SELECT task_subtasks (User B melihat % baris milik User A)', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_a;
  IF v_count <> 0 THEN
    RAISE NOTICE 'GAGAL: isolasi SELECT profiles (User B melihat profil User A)';
    RAISE EXCEPTION 'GAGAL: isolasi SELECT profiles (User B melihat profil User A)';
  END IF;
  RAISE NOTICE 'LULUS: 3. User B tidak dapat membaca profiles, tasks, atau task_subtasks milik User A.';

  -- User B tidak boleh mengubah atau menghapus task User A
  UPDATE public.tasks SET title = 'Dibajak Bob' WHERE id = v_task_a;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE NOTICE 'GAGAL: isolasi UPDATE tasks (User B mengubah % baris)', v_count;
    RAISE EXCEPTION 'GAGAL: isolasi UPDATE tasks (User B mengubah % baris)', v_count;
  END IF;

  DELETE FROM public.tasks WHERE id = v_task_a;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE NOTICE 'GAGAL: isolasi DELETE tasks (User B menghapus % baris)', v_count;
    RAISE EXCEPTION 'GAGAL: isolasi DELETE tasks (User B menghapus % baris)', v_count;
  END IF;
  RAISE NOTICE 'LULUS: 4. User B tidak dapat UPDATE atau DELETE task milik User A.';

  -- User B tidak boleh menyisipkan task_subtasks ke task_id milik User A (meski memakai user_id = User B)
  BEGIN
    INSERT INTO public.task_subtasks (task_id, user_id, title)
    VALUES (v_task_a, v_user_b, 'Subtask Ilegal ke Task Alice');
    RAISE NOTICE 'GAGAL: pengaman subtask (User B menyisipkan subtask ke task User A)';
    RAISE EXCEPTION 'GAGAL: pengaman subtask (User B menyisipkan subtask ke task User A)';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'LULUS: 5. Policy WITH CHECK menolak User B menyisipkan subtask ke task milik User A.';
  END;

  -- User B tidak boleh menyisipkan task atas nama User A
  BEGIN
    INSERT INTO public.tasks (user_id, title)
    VALUES (v_user_a, 'Task Palsu Atas Nama Alice');
    RAISE NOTICE 'GAGAL: isolasi INSERT tasks (User B membuat task atas nama User A)';
    RAISE EXCEPTION 'GAGAL: isolasi INSERT tasks (User B membuat task atas nama User A)';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'LULUS: 6. Policy WITH CHECK menolak User B membuat task atas nama User A.';
  END;

  RESET ROLE;
END $$;

ROLLBACK;
