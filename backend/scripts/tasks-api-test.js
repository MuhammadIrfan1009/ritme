import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '../..');
const envTestPath = path.join(backendDir, '.env.test');
const rootEnvPath = path.resolve(backendDir, '../.env');

if (fs.existsSync(envTestPath)) {
  dotenv.config({ path: envTestPath });
}
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const REQUIRED_KEYS = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'TEST_USER_A_EMAIL',
  'TEST_USER_A_PASSWORD',
  'TEST_USER_B_EMAIL',
  'TEST_USER_B_PASSWORD',
];

for (const key of REQUIRED_KEYS) {
  if (!process.env[key] || !process.env[key].trim()) {
    console.error(`Missing ${key}. Please configure backend/.env.test (and .env).`);
    process.exit(1);
  }
}

const BASE_URL = process.env.TEST_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data?.session?.access_token) {
    throw new Error(`Failed to sign in ${email}: ${error?.message || 'no session'}`);
  }
  return data.session.access_token;
}

async function api(pathname, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function run() {
  const tokenA = await signIn(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);
  const tokenB = await signIn(process.env.TEST_USER_B_EMAIL, process.env.TEST_USER_B_PASSWORD);
  const createdIds = [];
  const createdIdsB = [];

  try {
    // 1. Klien mengirim completed_at ditolak oleh validasi ketat (400 VALIDATION_ERROR)
    const rejectedCompletedAt = await api('/api/tasks', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Task dengan completed_at dari klien',
        completed_at: '2026-01-01T00:00:00Z',
      },
    });
    assert.equal(rejectedCompletedAt.status, 400);
    assert.equal(rejectedCompletedAt.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS: completed_at yang dikirim klien ditolak (400 VALIDATION_ERROR).');

    // 2. Akun A membuat task (201) & priority_rank tidak bocor di respons
    const created = await api('/api/tasks', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Task Uji Akun A',
        description: 'Deskripsi uji',
        category: 'pekerjaan',
        priority: 'high',
        due_date: '2026-12-25',
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.success, true);
    assert.equal(created.json.data.completed_at, null);
    assert.equal('priority_rank' in created.json.data, false);
    const taskId = created.json.data.id;
    createdIds.push(taskId);
    console.log('LULUS: Akun A berhasil POST /api/tasks (201) tanpa priority_rank di respons.');

    // 3. Akun A GET list & GET detail
    const listA = await api('/api/tasks?sort=priority&order=desc', { token: tokenA });
    assert.equal(listA.status, 200);
    assert.ok(listA.json.data.some((t) => t.id === taskId));
    assert.equal('priority_rank' in listA.json.data[0], false);
    assert.ok(typeof listA.json.meta.total === 'number');

    const detailA = await api(`/api/tasks/${taskId}`, { token: tokenA });
    assert.equal(detailA.status, 200);
    assert.equal('priority_rank' in detailA.json.data, false);
    assert.ok(Array.isArray(detailA.json.data.subtasks));
    console.log('LULUS: Akun A berhasil GET /api/tasks dan GET /api/tasks/:id.');

    // 4. PUT tanpa category ditolak (400 VALIDATION_ERROR)
    const putMissingCategory = await api(`/api/tasks/${taskId}`, {
      method: 'PUT',
      token: tokenA,
      body: {
        title: 'Tanpa kategori',
        description: null,
        priority: 'medium',
        status: 'pending',
        due_date: null,
      },
    });
    assert.equal(putMissingCategory.status, 400);
    assert.equal(putMissingCategory.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS: PUT tanpa category ditolak (400 VALIDATION_ERROR).');

    // 5. Akun A PUT lengkap & PATCH status
    const updatedA = await api(`/api/tasks/${taskId}`, {
      method: 'PUT',
      token: tokenA,
      body: {
        title: 'Task Uji Akun A (Revisi)',
        description: null,
        category: 'akademik',
        priority: 'medium',
        status: 'in_progress',
        due_date: null,
      },
    });
    assert.equal(updatedA.status, 200);
    assert.equal(updatedA.json.data.title, 'Task Uji Akun A (Revisi)');

    const patchedA = await api(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      token: tokenA,
      body: { status: 'completed' },
    });
    assert.equal(patchedA.status, 200);
    assert.ok(patchedA.json.data.completed_at !== null);
    console.log('LULUS: Akun A berhasil PUT dan PATCH /api/tasks/:id/status.');

    // 6. Akun B mendapat 404 untuk GET/PUT/PATCH/DELETE task milik A
    const getB = await api(`/api/tasks/${taskId}`, { token: tokenB });
    assert.equal(getB.status, 404);
    assert.equal(getB.json.error.code, 'TASK_NOT_FOUND');

    const putB = await api(`/api/tasks/${taskId}`, {
      method: 'PUT',
      token: tokenB,
      body: {
        title: 'Dibajak B',
        description: null,
        category: 'personal',
        priority: 'low',
        status: 'pending',
        due_date: null,
      },
    });
    assert.equal(putB.status, 404);
    assert.equal(putB.json.error.code, 'TASK_NOT_FOUND');

    const patchB = await api(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      token: tokenB,
      body: { status: 'pending' },
    });
    assert.equal(patchB.status, 404);
    assert.equal(patchB.json.error.code, 'TASK_NOT_FOUND');

    const deleteB = await api(`/api/tasks/${taskId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(deleteB.status, 404);
    assert.equal(deleteB.json.error.code, 'TASK_NOT_FOUND');
    console.log('LULUS: Akun B mendapat 404 TASK_NOT_FOUND untuk GET/PUT/PATCH/DELETE task A.');

    // 7. Daftar Akun B tidak memuat task A
    const listB = await api('/api/tasks', { token: tokenB });
    assert.equal(listB.status, 200);
    assert.equal(listB.json.data.some((t) => t.id === taskId), false);
    console.log('LULUS: Daftar GET /api/tasks Akun B tidak memuat task A.');

    // 8. Pengujian pencarian q (skenario 2a-2e)
    const searchSeed = [
      { title: 'alpha', description: 'Catatan tersembunyi phoenix', status: 'completed' },
      { title: 'beta', description: 'Catatan biasa', status: 'pending' },
      { title: 'Diskon 50% hari ini', description: null, status: 'pending' },
      { title: 'Diskon 500 rupiah', description: null, status: 'pending' },
    ];
    for (const item of searchSeed) {
      const res = await api('/api/tasks', { method: 'POST', token: tokenA, body: item });
      assert.equal(res.status, 201);
      createdIds.push(res.json.data.id);
    }

    const q2a = await api(`/api/tasks?q=${encodeURIComponent('zzz,status.eq.completed')}`, { token: tokenA });
    assert.equal(q2a.status, 200);
    assert.equal(q2a.json.data.length, 0);
    console.log('LULUS 2a: q = zzz,status.eq.completed menghasilkan 0 baris.');

    const q2b = await api(`/api/tasks?q=${encodeURIComponent('a,b)(%')}`, { token: tokenA });
    assert.equal(q2b.status, 200);
    console.log('LULUS 2b: q = a,b)(% mengembalikan 200.');

    const q2c = await api(`/api/tasks?q=${encodeURIComponent('"\\')}`, { token: tokenA });
    assert.equal(q2c.status, 200);
    console.log('LULUS 2c: q berisi " dan \\ mengembalikan 200.');

    const q2d = await api(`/api/tasks?q=${encodeURIComponent('50%')}`, { token: tokenA });
    assert.equal(q2d.status, 200);
    assert.ok(q2d.json.data.some((t) => t.title === 'Diskon 50% hari ini'));
    assert.equal(q2d.json.data.some((t) => t.title === 'Diskon 500 rupiah'), false);
    console.log('LULUS 2d: q = 50% hanya cocok literal "Diskon 50% hari ini".');

    const q2eTitle = await api('/api/tasks?q=alp', { token: tokenA });
    assert.equal(q2eTitle.status, 200);
    assert.ok(q2eTitle.json.data.some((t) => t.title === 'alpha'));

    const q2eDesc = await api('/api/tasks?q=phoenix', { token: tokenA });
    assert.equal(q2eDesc.status, 200);
    assert.ok(q2eDesc.json.data.some((t) => t.title === 'alpha'));
    console.log('LULUS 2e: q menemukan task lewat judul dan deskripsi.');

    // =========================================================================
    // BAGIAN A: Tambahan uji Task API (sort, due_date nulls last, paginasi, filter)
    // =========================================================================

    // A1: sort=priority desc & asc
    for (const prio of ['low', 'high', 'medium']) {
      const r = await api('/api/tasks', {
        method: 'POST',
        token: tokenA,
        body: { title: `prio-sort-test ${prio}`, priority: prio },
      });
      assert.equal(r.status, 201);
      createdIds.push(r.json.data.id);
    }
    const prioDesc = await api('/api/tasks?q=prio-sort-test&sort=priority&order=desc', { token: tokenA });
    assert.equal(prioDesc.status, 200);
    assert.deepEqual(prioDesc.json.data.map((t) => t.priority), ['high', 'medium', 'low']);

    const prioAsc = await api('/api/tasks?q=prio-sort-test&sort=priority&order=asc', { token: tokenA });
    assert.equal(prioAsc.status, 200);
    assert.deepEqual(prioAsc.json.data.map((t) => t.priority), ['low', 'medium', 'high']);
    console.log('LULUS A1: sort=priority desc (high,medium,low) dan asc (low,medium,high).');

    // A2: sort=due_date (nulls last untuk asc maupun desc)
    for (const due of ['2026-12-20', null, '2026-12-25']) {
      const r = await api('/api/tasks', {
        method: 'POST',
        token: tokenA,
        body: { title: `due-sort-test ${due || 'null'}`, due_date: due },
      });
      assert.equal(r.status, 201);
      createdIds.push(r.json.data.id);
    }
    const dueAsc = await api('/api/tasks?q=due-sort-test&sort=due_date&order=asc', { token: tokenA });
    assert.equal(dueAsc.status, 200);
    assert.deepEqual(dueAsc.json.data.map((t) => t.due_date), ['2026-12-20', '2026-12-25', null]);

    const dueDesc = await api('/api/tasks?q=due-sort-test&sort=due_date&order=desc', { token: tokenA });
    assert.equal(dueDesc.status, 200);
    assert.deepEqual(dueDesc.json.data.map((t) => t.due_date), ['2026-12-25', '2026-12-20', null]);
    console.log('LULUS A2: sort=due_date menempatkan null di akhir untuk asc dan desc.');

    // A3: Paginasi (limit=2, meta.total, meta.total_pages, halaman terakhir, limit=999 -> 400)
    const page1 = await api('/api/tasks?limit=2&page=1', { token: tokenA });
    assert.equal(page1.status, 200);
    assert.equal(page1.json.data.length, 2);
    assert.ok(page1.json.meta.total >= 5);
    assert.equal(page1.json.meta.total_pages, Math.ceil(page1.json.meta.total / 2));

    const lastPage = await api(`/api/tasks?limit=2&page=${page1.json.meta.total_pages}`, { token: tokenA });
    assert.equal(lastPage.status, 200);
    assert.ok(lastPage.json.data.length >= 1 && lastPage.json.data.length <= 2);
    assert.ok((page1.json.meta.total_pages - 1) * 2 + lastPage.json.data.length === page1.json.meta.total);

    const badLimit = await api('/api/tasks?limit=999', { token: tokenA });
    assert.equal(badLimit.status, 400);
    assert.equal(badLimit.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS A3: Paginasi limit=2 akurat dan limit=999 mengembalikan 400.');

    // A4: status=pending,in_progress & status=salah -> 400
    const multiStatus = await api('/api/tasks?status=pending,in_progress&limit=50', { token: tokenA });
    assert.equal(multiStatus.status, 200);
    assert.ok(multiStatus.json.data.length > 0);
    assert.ok(multiStatus.json.data.every((t) => t.status === 'pending' || t.status === 'in_progress'));

    const badStatus = await api('/api/tasks?status=salah', { token: tokenA });
    assert.equal(badStatus.status, 400);
    assert.equal(badStatus.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS A4: Filter multi-status akurat dan status=salah mengembalikan 400.');

    // A5: due_from/due_to inklusif, tanggal tidak valid -> 400, sort tidak valid -> 400
    for (const due of ['2026-11-01', '2026-11-05', '2026-11-10']) {
      const r = await api('/api/tasks', {
        method: 'POST',
        token: tokenA,
        body: { title: `range-test ${due}`, due_date: due },
      });
      assert.equal(r.status, 201);
      createdIds.push(r.json.data.id);
    }
    const rangeRes = await api('/api/tasks?q=range-test&due_from=2026-11-01&due_to=2026-11-05', { token: tokenA });
    assert.equal(rangeRes.status, 200);
    const rangeDates = rangeRes.json.data.map((t) => t.due_date).sort();
    assert.deepEqual(rangeDates, ['2026-11-01', '2026-11-05']);

    const badDueFrom = await api('/api/tasks?due_from=2026-02-30', { token: tokenA });
    assert.equal(badDueFrom.status, 400);
    assert.equal(badDueFrom.json.error.code, 'VALIDATION_ERROR');

    const badSort = await api('/api/tasks?sort=title', { token: tokenA });
    assert.equal(badSort.status, 400);
    assert.equal(badSort.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS A5: due_from/due_to inklusif, tanggal tidak valid -> 400, sort tidak valid -> 400.');

    // =========================================================================
    // BAGIAN B: Subtask API
    // =========================================================================
    const subParentRes = await api('/api/tasks', {
      method: 'POST',
      token: tokenA,
      body: { title: 'subtask-parent-test' },
    });
    assert.equal(subParentRes.status, 201);
    const subParentId = subParentRes.json.data.id;
    createdIds.push(subParentId);

    // B1: Akun A menambah batch 3 subtask (201, position berurutan)
    const batch3 = await api(`/api/tasks/${subParentId}/subtasks`, {
      method: 'POST',
      token: tokenA,
      body: {
        subtasks: [{ title: 'Sub 1' }, { title: 'Sub 2' }, { title: 'Sub 3' }],
      },
    });
    assert.equal(batch3.status, 201);
    assert.equal(batch3.json.data.length, 3);
    assert.deepEqual(batch3.json.data.map((s) => s.position), [0, 1, 2]);
    const [sub1, sub2, sub3] = batch3.json.data;

    // B2: Centang 1 subtask -> subtasks_done=1, subtasks_total=3; lalu hapus 1 -> subtasks_total=2
    const checked = await api(`/api/subtasks/${sub1.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { is_done: true },
    });
    assert.equal(checked.status, 200);
    assert.equal(checked.json.data.is_done, true);

    const listAfterCheck = await api('/api/tasks?q=subtask-parent-test', { token: tokenA });
    assert.equal(listAfterCheck.status, 200);
    assert.equal(listAfterCheck.json.data[0].subtasks_done, 1);
    assert.equal(listAfterCheck.json.data[0].subtasks_total, 3);

    const delSub2 = await api(`/api/subtasks/${sub2.id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delSub2.status, 200);
    assert.equal(delSub2.json.data.id, sub2.id);

    const listAfterDel = await api('/api/tasks?q=subtask-parent-test', { token: tokenA });
    assert.equal(listAfterDel.status, 200);
    assert.equal(listAfterDel.json.data[0].subtasks_done, 1);
    assert.equal(listAfterDel.json.data[0].subtasks_total, 2);

    const detailWithSubs = await api(`/api/tasks/${subParentId}`, { token: tokenA });
    assert.equal(detailWithSubs.status, 200);
    assert.deepEqual(detailWithSubs.json.data.subtasks.map((s) => s.id), [sub1.id, sub3.id]);
    console.log('LULUS B1-B2: Batch 3 subtask, centang (1/3), hapus (1/2), dan urutan position.');

    // B3: Akun B mendapat 404 untuk POST/PATCH/DELETE subtask milik A; UUID invalid -> 400
    const postSubB = await api(`/api/tasks/${subParentId}/subtasks`, {
      method: 'POST',
      token: tokenB,
      body: { subtasks: [{ title: 'Ilegal B' }] },
    });
    assert.equal(postSubB.status, 404);
    assert.equal(postSubB.json.error.code, 'TASK_NOT_FOUND');

    const patchSubB = await api(`/api/subtasks/${sub1.id}`, {
      method: 'PATCH',
      token: tokenB,
      body: { is_done: false },
    });
    assert.equal(patchSubB.status, 404);
    assert.equal(patchSubB.json.error.code, 'SUBTASK_NOT_FOUND');

    const delSubB = await api(`/api/subtasks/${sub1.id}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(delSubB.status, 404);
    assert.equal(delSubB.json.error.code, 'SUBTASK_NOT_FOUND');

    const badSubUuid = await api('/api/subtasks/bukan-uuid', {
      method: 'PATCH',
      token: tokenA,
      body: { is_done: true },
    });
    assert.equal(badSubUuid.status, 400);
    assert.equal(badSubUuid.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS B3: Akun B mendapat 404 untuk POST/PATCH/DELETE subtask A, dan UUID invalid -> 400.');

    // B4: Batch 21 item -> 400; subtask ke-51 -> 400
    const batch21Items = Array.from({ length: 21 }, (_, i) => ({ title: `Batch ${i + 1}` }));
    const res21 = await api(`/api/tasks/${subParentId}/subtasks`, {
      method: 'POST',
      token: tokenA,
      body: { subtasks: batch21Items },
    });
    assert.equal(res21.status, 400);
    assert.equal(res21.json.error.code, 'VALIDATION_ERROR');

    // Saat ini ada 2 subtask (sub1, sub3). Tambah 20 + 20 + 8 = 48 -> total 50
    for (const count of [20, 20, 8]) {
      const items = Array.from({ length: count }, (_, i) => ({ title: `Fill ${i + 1}` }));
      const fillRes = await api(`/api/tasks/${subParentId}/subtasks`, {
        method: 'POST',
        token: tokenA,
        body: { subtasks: items },
      });
      assert.equal(fillRes.status, 201);
    }

    const res51 = await api(`/api/tasks/${subParentId}/subtasks`, {
      method: 'POST',
      token: tokenA,
      body: { subtasks: [{ title: 'Subtask ke-51' }] },
    });
    assert.equal(res51.status, 400);
    assert.equal(res51.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS B4: Batch 21 item -> 400 dan subtask ke-51 -> 400.');

    // B5: Menghapus task menghapus subtask-nya (cascade)
    const delParent = await api(`/api/tasks/${subParentId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delParent.status, 200);
    createdIds.splice(createdIds.indexOf(subParentId), 1);

    const checkCascade = await api(`/api/subtasks/${sub1.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { title: 'Harusnya sudah terhapus' },
    });
    assert.equal(checkCascade.status, 404);
    assert.equal(checkCascade.json.error.code, 'SUBTASK_NOT_FOUND');
    console.log('LULUS B5: Menghapus task menghapus subtask-nya secara cascade.');

    // =========================================================================
    // BAGIAN C: Statistik Dasar (GET /api/stats)
    // =========================================================================
    const REF_DATE = '2026-12-19';

    // C1: Tanpa token -> 401; tanpa date -> 400; date=2026-02-30 -> 400
    const statsNoToken = await api(`/api/stats?date=${REF_DATE}`);
    assert.equal(statsNoToken.status, 401);

    const statsNoDate = await api('/api/stats', { token: tokenA });
    assert.equal(statsNoDate.status, 400);
    assert.equal(statsNoDate.json.error.code, 'VALIDATION_ERROR');

    const statsBadDate = await api('/api/stats?date=2026-02-30', { token: tokenA });
    assert.equal(statsBadDate.status, 400);
    assert.equal(statsBadDate.json.error.code, 'VALIDATION_ERROR');
    console.log('LULUS C1: /api/stats tanpa token (401), tanpa date (400), date=2026-02-30 (400).');

    // C2: Baseline A lalu seeding 5 task uji
    const baseARes = await api(`/api/stats?date=${REF_DATE}`, { token: tokenA });
    assert.equal(baseARes.status, 200);
    const baseA = baseARes.json.data;

    const statsSeedA = [
      { title: 'stats-1', status: 'pending', category: 'akademik', due_date: '2026-12-18' },
      { title: 'stats-2', status: 'in_progress', category: 'pekerjaan', due_date: '2026-12-19' },
      { title: 'stats-3', status: 'completed', category: 'personal', due_date: '2026-12-18' },
      { title: 'stats-4', status: 'pending', category: 'lainnya', due_date: null },
      { title: 'stats-5', status: 'completed', category: 'lainnya', due_date: '2026-12-19' },
    ];
    const seededAIds = [];
    for (const item of statsSeedA) {
      const r = await api('/api/tasks', { method: 'POST', token: tokenA, body: item });
      assert.equal(r.status, 201);
      createdIds.push(r.json.data.id);
      seededAIds.push(r.json.data.id);
    }

    const afterARes = await api(`/api/stats?date=${REF_DATE}`, { token: tokenA });
    assert.equal(afterARes.status, 200);
    const afterA = afterARes.json.data;

    assert.equal(afterA.total - baseA.total, 5);
    assert.equal(afterA.by_status.pending - baseA.by_status.pending, 2);
    assert.equal(afterA.by_status.in_progress - baseA.by_status.in_progress, 1);
    assert.equal(afterA.by_status.completed - baseA.by_status.completed, 2);
    assert.equal(afterA.by_category.akademik - baseA.by_category.akademik, 1);
    assert.equal(afterA.by_category.pekerjaan - baseA.by_category.pekerjaan, 1);
    assert.equal(afterA.by_category.personal - baseA.by_category.personal, 1);
    assert.equal(afterA.by_category.lainnya - baseA.by_category.lainnya, 2);
    assert.equal(afterA.overdue - baseA.overdue, 1);
    assert.equal(afterA.due_today - baseA.due_today, 1);
    const expectedProgress = afterA.total === 0 ? 0 : Math.round((100 * afterA.by_status.completed) / afterA.total);
    assert.equal(afterA.progress_percent, expectedProgress);
    console.log('LULUS C2: Selisih statistik Akun A (total, status, kategori, overdue, due_today, progress_percent) akurat.');

    // C3: Akun B membuat 1 task pending -> B bertambah 1, A tidak berubah
    const baseBRes = await api(`/api/stats?date=${REF_DATE}`, { token: tokenB });
    assert.equal(baseBRes.status, 200);
    const baseB = baseBRes.json.data;

    const taskBRes = await api('/api/tasks', {
      method: 'POST',
      token: tokenB,
      body: { title: 'stats-b-1', status: 'pending' },
    });
    assert.equal(taskBRes.status, 201);
    createdIdsB.push(taskBRes.json.data.id);

    const afterBRes = await api(`/api/stats?date=${REF_DATE}`, { token: tokenB });
    assert.equal(afterBRes.status, 200);
    assert.equal(afterBRes.json.data.total - baseB.total, 1);
    assert.equal(afterBRes.json.data.by_status.pending - baseB.by_status.pending, 1);

    const checkAUnchanged = await api(`/api/stats?date=${REF_DATE}`, { token: tokenA });
    assert.deepEqual(checkAUnchanged.json.data, afterA);
    console.log('LULUS C3: Isolasi statistik Akun A dan Akun B terjaga.');

    // C4: Hapus semua task uji A -> statistik A kembali ke baseline
    for (const id of seededAIds) {
      const del = await api(`/api/tasks/${id}`, { method: 'DELETE', token: tokenA });
      assert.equal(del.status, 200);
      const idx = createdIds.indexOf(id);
      if (idx !== -1) createdIds.splice(idx, 1);
    }
    const backToBaseA = await api(`/api/stats?date=${REF_DATE}`, { token: tokenA });
    assert.deepEqual(backToBaseA.json.data, baseA);
    console.log('LULUS C4: Setelah task uji A dihapus, statistik A kembali ke baseline.');
  } finally {
    for (const id of createdIds) {
      await api(`/api/tasks/${id}`, { method: 'DELETE', token: tokenA });
    }
    for (const id of createdIdsB) {
      await api(`/api/tasks/${id}`, { method: 'DELETE', token: tokenB });
    }
    console.log(`Cleanup selesai (${createdIds.length} task uji A dan ${createdIdsB.length} task uji B tersisa dihapus).`);
  }
}

run().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
