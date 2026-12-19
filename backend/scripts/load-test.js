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

if (fs.existsSync(envTestPath)) dotenv.config({ path: envTestPath });
if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath });

const BASE_URL = process.env.TEST_BASE_URL || `http://localhost:${process.env.PORT || 3999}`;
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(pathname, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const start = performance.now();
  const res = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ms = performance.now() - start;
  const json = await res.json();
  return { status: res.status, json, ms };
}

function summarizeMs(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
  return `min=${min.toFixed(1)}ms median=${median.toFixed(1)}ms p95=${p95.toFixed(1)}ms maks=${max.toFixed(1)}ms`;
}

async function run() {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: process.env.TEST_USER_A_EMAIL,
    password: process.env.TEST_USER_A_PASSWORD,
  });
  if (error || !data?.session?.access_token) {
    throw new Error('Failed to sign in User A');
  }
  const tokenA = data.session.access_token;

  const baseStatsRes = await api('/api/stats?date=2026-12-19', { token: tokenA });
  assert.equal(baseStatsRes.status, 200);
  const baseTotal = baseStatsRes.json.data.total;

  const createdIds = [];
  try {
    // Buat 65 task dengan jeda 700ms agar aman di bawah 90 req/menit
    for (let i = 1; i <= 65; i += 1) {
      const res = await api('/api/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: `LoadTask-${String(i).padStart(2, '0')}`,
          category: i % 2 === 0 ? 'akademik' : 'pekerjaan',
          priority: i % 3 === 0 ? 'high' : 'medium',
          status: i % 5 === 0 ? 'in_progress' : 'pending',
        },
      });
      assert.equal(res.status, 201, `POST #${i} got ${res.status}`);
      createdIds.push(res.json.data.id);
      if (i < 65) await sleep(700);
    }
    console.log('LULUS: 65 task berhasil dibuat untuk akun A.');

    // Paginasi limit=20 halaman 1-4 (total >= 65, tanpa duplikat ID)
    const seen = new Set();
    let expectedTotal = null;
    for (let p = 1; p <= 4; p += 1) {
      const r = await api(`/api/tasks?q=LoadTask-&limit=20&page=${p}`, { token: tokenA });
      assert.equal(r.status, 200);
      if (expectedTotal === null) expectedTotal = r.json.meta.total;
      assert.equal(expectedTotal, 65);
      assert.equal(r.json.meta.total_pages, 4);
      const expectedLen = p < 4 ? 20 : 5;
      assert.equal(r.json.data.length, expectedLen);
      for (const item of r.json.data) {
        assert.equal(seen.has(item.id), false, `Duplicate ID across pages: ${item.id}`);
        seen.add(item.id);
      }
    }
    assert.equal(seen.size, 65);

    const p50_2 = await api('/api/tasks?q=LoadTask-&limit=50&page=2', { token: tokenA });
    assert.equal(p50_2.status, 200);
    assert.equal(p50_2.json.data.length, 15);
    console.log('LULUS: Paginasi limit=20 (4 halaman, 65 unik) dan limit=50 hal 2 (15 item) akurat.');

    const statsAfter = await api('/api/stats?date=2026-12-19', { token: tokenA });
    assert.equal(statsAfter.status, 200);
    assert.equal(statsAfter.json.data.total, baseTotal + 65);

    const filtered = await api('/api/tasks?q=LoadTask-&category=akademik&priority=high&limit=50', { token: tokenA });
    assert.equal(filtered.status, 200);
    assert.ok(filtered.json.data.every((t) => t.category === 'akademik' && t.priority === 'high'));
    console.log(`LULUS: Stats total=${statsAfter.json.data.total} (baseline ${baseTotal} + 65) dan filter/search akurat.`);

    // Tunggu jendela rate-limit 62 detik agar 40 pengukuran + 65 cleanup aman
    console.log('Menunggu 62 detik untuk reset jendela rate limit sebelum uji latensi...');
    await sleep(62000);

    const taskTimings = [];
    const statsTimings = [];
    for (let i = 0; i < 20; i += 1) {
      const rt = await api('/api/tasks?limit=50', { token: tokenA });
      assert.equal(rt.status, 200, `Latency tasks #${i} got ${rt.status}`);
      taskTimings.push(rt.ms);

      const rs = await api('/api/stats?date=2026-12-19', { token: tokenA });
      assert.equal(rs.status, 200, `Latency stats #${i} got ${rs.status}`);
      statsTimings.push(rs.ms);
    }
    console.log(`LULUS Latensi GET /api/tasks?limit=50 (20x): ${summarizeMs(taskTimings)}`);
    console.log(`LULUS Latensi GET /api/stats (20x): ${summarizeMs(statsTimings)}`);
  } finally {
    // Pastikan cleanup 65 task tidak kena rate limit (tunggu 62s jika sudah kirim banyak req)
    console.log('Menunggu 62 detik sebelum cleanup 65 task agar bebas rate limit...');
    await sleep(62000);
    let deleted = 0;
    for (const id of createdIds) {
      const del = await api(`/api/tasks/${id}`, { method: 'DELETE', token: tokenA });
      if (del.status === 200) deleted += 1;
    }
    console.log(`Cleanup load-test selesai (${deleted}/${createdIds.length} task dihapus).`);
  }
}

run().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
