import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '../..');
const envTestPath = path.join(backendDir, '.env.test');
const rootEnvPath = path.resolve(backendDir, '../.env');

if (fs.existsSync(envTestPath)) dotenv.config({ path: envTestPath });
if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath });

const REQUIRED = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'TEST_USER_A_EMAIL',
  'TEST_USER_A_PASSWORD',
  'TEST_USER_B_EMAIL',
  'TEST_USER_B_PASSWORD',
];
for (const k of REQUIRED) {
  if (!process.env[k]?.trim()) {
    console.error(`Missing ${k}`);
    process.exit(1);
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL.replace(/\/$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY;

async function signInRest(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data?.access_token || !data?.user?.id) {
    throw new Error(`Auth failed (HTTP ${res.status})`);
  }
  return { token: data.access_token, userId: data.user.id };
}

async function rest(pathname, { method = 'GET', token, body, prefer } = {}) {
  const headers = {
    apikey: ANON_KEY,
    Accept: 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;

  const res = await fetch(`${SUPABASE_URL}/rest/v1${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function run() {
  const userA = await signInRest(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);
  const userB = await signInRest(process.env.TEST_USER_B_EMAIL, process.env.TEST_USER_B_PASSWORD);

  const cleanupTasksA = [];
  const cleanupTasksB = [];

  try {
    // Setup: 1 task + 2 subtasks milik A lewat REST
    const taskARes = await rest('/tasks', {
      method: 'POST',
      token: userA.token,
      prefer: 'return=representation',
      body: { user_id: userA.userId, title: 'RLS REST Task A', category: 'pekerjaan' },
    });
    assert.equal(taskARes.status, 201);
    const taskA = taskARes.json[0];
    cleanupTasksA.push(taskA.id);

    const subsARes = await rest('/task_subtasks', {
      method: 'POST',
      token: userA.token,
      prefer: 'return=representation',
      body: [
        { task_id: taskA.id, user_id: userA.userId, title: 'RLS Sub 1', position: 0 },
        { task_id: taskA.id, user_id: userA.userId, title: 'RLS Sub 2', position: 1 },
      ],
    });
    assert.equal(subsARes.status, 201);
    const subA1 = subsARes.json[0];

    // A1 (sanity): A membaca task, subtask, profil sendiri lewat REST
    const aReadTask = await rest(`/tasks?id=eq.${taskA.id}`, { token: userA.token });
    const aReadSubs = await rest(`/task_subtasks?task_id=eq.${taskA.id}`, { token: userA.token });
    const aReadProf = await rest(`/profiles?id=eq.${userA.userId}`, { token: userA.token });
    assert.equal(aReadTask.status, 200);
    assert.equal(aReadTask.json.length, 1);
    assert.equal(aReadSubs.status, 200);
    assert.equal(aReadSubs.json.length, 2);
    assert.equal(aReadProf.status, 200);
    assert.equal(aReadProf.json.length, 1);
    console.log('LULUS A1: Sanity A membaca task(1), subtask(2), profil(1) lewat REST.');

    // A2: Tanpa token pengguna (hanya apikey)
    const anonTasks = await rest('/tasks?select=id');
    const anonSubs = await rest('/task_subtasks?select=id');
    const anonProfs = await rest('/profiles?select=id');
    for (const [name, r] of [['tasks', anonTasks], ['task_subtasks', anonSubs], ['profiles', anonProfs]]) {
      const ok = r.status === 401 || r.status === 403 || (r.status === 200 && Array.isArray(r.json) && r.json.length === 0);
      assert.ok(ok, `A2 failed for ${name}: status=${r.status}`);
    }
    console.log(`LULUS A2: Tanpa token (hanya apikey) -> tasks:${anonTasks.status}, subtasks:${anonSubs.status}, profiles:${anonProfs.status}.`);

    // A3: B SELECT task A, subtask A, profil A -> 0 baris
    const bReadTask = await rest(`/tasks?id=eq.${taskA.id}`, { token: userB.token });
    const bReadSub = await rest(`/task_subtasks?id=eq.${subA1.id}`, { token: userB.token });
    const bReadProf = await rest(`/profiles?id=eq.${userA.userId}`, { token: userB.token });
    assert.equal(bReadTask.json.length, 0);
    assert.equal(bReadSub.json.length, 0);
    assert.equal(bReadProf.json.length, 0);
    console.log('LULUS A3: B SELECT task A (0), subtask A (0), profil A (0).');

    // A4: B PATCH/DELETE task A, subtask A, profil A (Prefer: return=representation) -> 0 baris terpengaruh
    const bPatchTask = await rest(`/tasks?id=eq.${taskA.id}`, {
      method: 'PATCH',
      token: userB.token,
      prefer: 'return=representation',
      body: { title: 'Dibajak B' },
    });
    const bPatchSub = await rest(`/task_subtasks?id=eq.${subA1.id}`, {
      method: 'PATCH',
      token: userB.token,
      prefer: 'return=representation',
      body: { title: 'Dibajak B' },
    });
    const bPatchProf = await rest(`/profiles?id=eq.${userA.userId}`, {
      method: 'PATCH',
      token: userB.token,
      prefer: 'return=representation',
      body: { display_name: 'Dibajak B' },
    });
    const bDelTask = await rest(`/tasks?id=eq.${taskA.id}`, {
      method: 'DELETE',
      token: userB.token,
      prefer: 'return=representation',
    });
    const bDelSub = await rest(`/task_subtasks?id=eq.${subA1.id}`, {
      method: 'DELETE',
      token: userB.token,
      prefer: 'return=representation',
    });
    for (const r of [bPatchTask, bPatchSub, bPatchProf, bDelTask, bDelSub]) {
      assert.ok(Array.isArray(r.json) && r.json.length === 0);
    }
    const verifyA = await rest(`/tasks?id=eq.${taskA.id}`, { token: userA.token });
    assert.equal(verifyA.json.length, 1);
    assert.equal(verifyA.json[0].title, 'RLS REST Task A');
    console.log('LULUS A4: B PATCH/DELETE milik A -> 0 baris terpengaruh; data A utuh.');

    // A5: B INSERT task dengan user_id = id A -> ditolak; B INSERT subtask ke task A (user_id B lalu A) -> ditolak
    const bInsTaskAsA = await rest('/tasks', {
      method: 'POST',
      token: userB.token,
      body: { user_id: userA.userId, title: 'Palsu' },
    });
    assert.equal(bInsTaskAsA.status, 403);

    const bInsSubAsB = await rest('/task_subtasks', {
      method: 'POST',
      token: userB.token,
      body: { task_id: taskA.id, user_id: userB.userId, title: 'Sub palsu B' },
    });
    assert.equal(bInsSubAsB.status, 403);

    const bInsSubAsA = await rest('/task_subtasks', {
      method: 'POST',
      token: userB.token,
      body: { task_id: taskA.id, user_id: userA.userId, title: 'Sub palsu A' },
    });
    assert.equal(bInsSubAsA.status, 403);
    console.log(`LULUS A5: B INSERT lintas user ditolak (codes: ${bInsTaskAsA.json?.code}, ${bInsSubAsB.json?.code}, ${bInsSubAsA.json?.code}).`);

    // A6: B UPDATE task B sendiri dengan user_id diganti id A -> ditolak
    const taskBRes = await rest('/tasks', {
      method: 'POST',
      token: userB.token,
      prefer: 'return=representation',
      body: { user_id: userB.userId, title: 'Task B sendiri' },
    });
    assert.equal(taskBRes.status, 201);
    const taskB = taskBRes.json[0];
    cleanupTasksB.push(taskB.id);

    const bTransfer = await rest(`/tasks?id=eq.${taskB.id}`, {
      method: 'PATCH',
      token: userB.token,
      body: { user_id: userA.userId },
    });
    assert.equal(bTransfer.status, 403);
    console.log(`LULUS A6: B memindahkan user_id task B ke A ditolak (HTTP ${bTransfer.status}, code=${bTransfer.json?.code}).`);

    // A7: Batasan database sebagai lapisan terakhir
    const invalidCases = [
      ['category invalid', { user_id: userA.userId, title: 'Valid', category: 'invalid_cat' }],
      ['priority invalid', { user_id: userA.userId, title: 'Valid', priority: 'urgent' }],
      ['status invalid', { user_id: userA.userId, title: 'Valid', status: 'archived' }],
      ['title 151', { user_id: userA.userId, title: 'x'.repeat(151) }],
      ['title kosong', { user_id: userA.userId, title: '' }],
      ['description 2001', { user_id: userA.userId, title: 'Valid', description: 'd'.repeat(2001) }],
    ];
    const codes = [];
    for (const [label, body] of invalidCases) {
      const r = await rest('/tasks', { method: 'POST', token: userA.token, body });
      assert.equal(r.status, 400, `Expected 400 for ${label}, got ${r.status}`);
      codes.push(`${label}:${r.json?.code}`);
    }
    console.log(`LULUS A7: Semua constraint DB menolak input invalid (${codes.join(', ')}).`);

    // A8 (INFORMASIONAL)
    const restCompletedAtPending = await rest('/tasks', {
      method: 'POST',
      token: userA.token,
      prefer: 'return=representation',
      body: {
        user_id: userA.userId,
        title: 'Info completed_at pending',
        status: 'pending',
        completed_at: '2026-01-01T00:00:00Z',
      },
    });
    if (restCompletedAtPending.status === 201) {
      cleanupTasksA.push(restCompletedAtPending.json[0].id);
    }
    const restCompletedAtDone = await rest('/tasks', {
      method: 'POST',
      token: userA.token,
      prefer: 'return=representation',
      body: {
        user_id: userA.userId,
        title: 'Info completed_at completed',
        status: 'completed',
        completed_at: '2026-01-01T00:00:00Z',
      },
    });
    if (restCompletedAtDone.status === 201) {
      cleanupTasksA.push(restCompletedAtDone.json[0].id);
    }
    console.log(
      `INFORMASIONAL A8(i): REST completed_at pada status pending -> ${restCompletedAtPending.json?.[0]?.completed_at} (ditimpa NULL); pada status completed -> ${restCompletedAtDone.json?.[0]?.completed_at} (ditimpa now(), bukan 2026-01-01).`
    );

    // A8(ii): subtask ke-51 lewat REST
    const bulk50 = Array.from({ length: 50 }, (_, i) => ({
      task_id: taskA.id,
      user_id: userA.userId,
      title: `RestSub ${i + 1}`,
      position: i + 10,
    }));
    const ins50 = await rest('/task_subtasks', {
      method: 'POST',
      token: userA.token,
      body: bulk50,
    });
    console.log(
      `INFORMASIONAL A8(ii): Menambah 50+ subtask (total 52) langsung lewat REST -> HTTP ${ins50.status} (batas 50 hanya di backend Express, bukan constraint DB).`
    );
  } finally {
    for (const id of cleanupTasksA) {
      await rest(`/tasks?id=eq.${id}`, { method: 'DELETE', token: userA.token });
    }
    for (const id of cleanupTasksB) {
      await rest(`/tasks?id=eq.${id}`, { method: 'DELETE', token: userB.token });
    }
    console.log(`Cleanup REST selesai (${cleanupTasksA.length} task A dan ${cleanupTasksB.length} task B dihapus).`);
  }
}

run().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
