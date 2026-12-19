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

    // 2a: q = zzz,status.eq.completed -> 0 hasil
    const q2a = await api(`/api/tasks?q=${encodeURIComponent('zzz,status.eq.completed')}`, { token: tokenA });
    assert.equal(q2a.status, 200);
    assert.equal(q2a.json.data.length, 0);
    console.log('LULUS 2a: q = zzz,status.eq.completed menghasilkan 0 baris.');

    // 2b: q = a,b)(% -> 200
    const q2b = await api(`/api/tasks?q=${encodeURIComponent('a,b)(%')}`, { token: tokenA });
    assert.equal(q2b.status, 200);
    console.log('LULUS 2b: q = a,b)(% mengembalikan 200.');

    // 2c: q berisi " dan \ -> 200
    const q2c = await api(`/api/tasks?q=${encodeURIComponent('"\\')}`, { token: tokenA });
    assert.equal(q2c.status, 200);
    console.log('LULUS 2c: q berisi " dan \\ mengembalikan 200.');

    // 2d: q = 50% hanya cocok dengan "Diskon 50% hari ini"
    const q2d = await api(`/api/tasks?q=${encodeURIComponent('50%')}`, { token: tokenA });
    assert.equal(q2d.status, 200);
    assert.ok(q2d.json.data.some((t) => t.title === 'Diskon 50% hari ini'));
    assert.equal(q2d.json.data.some((t) => t.title === 'Diskon 500 rupiah'), false);
    console.log('LULUS 2d: q = 50% hanya cocok literal "Diskon 50% hari ini".');

    // 2e: q = alp (judul) dan q = phoenix (deskripsi) -> menemukan "alpha"
    const q2eTitle = await api('/api/tasks?q=alp', { token: tokenA });
    assert.equal(q2eTitle.status, 200);
    assert.ok(q2eTitle.json.data.some((t) => t.title === 'alpha'));

    const q2eDesc = await api('/api/tasks?q=phoenix', { token: tokenA });
    assert.equal(q2eDesc.status, 200);
    assert.ok(q2eDesc.json.data.some((t) => t.title === 'alpha'));
    console.log('LULUS 2e: q menemukan task lewat judul dan deskripsi.');
  } finally {
    for (const id of createdIds) {
      await api(`/api/tasks/${id}`, { method: 'DELETE', token: tokenA });
    }
    console.log(`Cleanup selesai (${createdIds.length} task uji dihapus).`);
  }
}

run().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
