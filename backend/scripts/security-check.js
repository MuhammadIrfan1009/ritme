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

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data?.session?.access_token) {
    throw new Error(`Failed to sign in (${error?.message || 'no session'})`);
  }
  return data.session.access_token;
}

async function runRateLimitBurst(tokenA, totalRequests, batchSize) {
  let count200 = 0;
  let count429 = 0;
  let otherStatus = 0;
  let sample429 = null;

  const start = performance.now();
  for (let offset = 0; offset < totalRequests; offset += batchSize) {
    const count = Math.min(batchSize, totalRequests - offset);
    const batch = Array.from({ length: count }, () =>
      fetch(`${BASE_URL}/api/profile`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      }).then(async (res) => {
        if (res.status === 429 && !sample429) {
          const headers = {};
          for (const [k, v] of res.headers.entries()) {
            if (k.toLowerCase().startsWith('ratelimit') || k.toLowerCase() === 'retry-after') {
              headers[k] = v;
            }
          }
          const body = await res.json().catch(() => null);
          sample429 = { status: res.status, headers, body };
        }
        return res.status;
      })
    );

    const statuses = await Promise.all(batch);
    for (const status of statuses) {
      if (status === 200) count200 += 1;
      else if (status === 429) count429 += 1;
      else otherStatus += 1;
    }
  }
  const durationSec = (performance.now() - start) / 1000;
  return { count200, count429, otherStatus, durationSec, sample429 };
}

async function run() {
  const tokenA = await signIn(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);
  const tokenB = await signIn(process.env.TEST_USER_B_EMAIL, process.env.TEST_USER_B_PASSWORD);

  // Sanity: GET /api/profile dengan token A valid harus 200
  const sanityA = await fetch(`${BASE_URL}/api/profile`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(sanityA.status, 200);
  console.log(`LULUS sanity: GET /api/profile (Akun A) -> HTTP ${sanityA.status}`);

  // C3: 120 GET /api/profile paralel (batch 30 via Promise.all)
  // Catatan: sanity di atas memakai 1 slot dari kuota 100/menit akun A.
  let c3 = await runRateLimitBurst(tokenA, 120, 30);
  console.log(
    `C3 (batch 30): 120 GET /api/profile selesai dalam ${c3.durationSec.toFixed(2)}s -> 200=${c3.count200}, 429=${c3.count429}, lainnya=${c3.otherStatus}.`
  );

  if (c3.durationSec > 55) {
    console.log('Durasi C3 > 55s; menunggu 65 detik lalu ulangi dengan konkurensi batch 60...');
    await sleep(65000);
    c3 = await runRateLimitBurst(tokenA, 120, 60);
    console.log(
      `C3 (batch 60): 120 GET /api/profile selesai dalam ${c3.durationSec.toFixed(2)}s -> 200=${c3.count200}, 429=${c3.count429}, lainnya=${c3.otherStatus}.`
    );
  }

  assert.equal(c3.otherStatus, 0);
  assert.ok(c3.count429 > 0, 'Expected 429 responses after exceeding 100 req/min');
  assert.ok(c3.sample429, 'Expected a sample 429 response');
  assert.equal(c3.sample429.body?.success, false);
  assert.equal(typeof c3.sample429.body?.error?.code, 'string');
  assert.equal(typeof c3.sample429.body?.error?.message, 'string');
  console.log(`LULUS C3 sample 429 status: ${c3.sample429.status}`);
  console.log(`LULUS C3 sample 429 body: ${JSON.stringify(c3.sample429.body)}`);
  console.log(`LULUS C3 sample 429 headers: ${JSON.stringify(c3.sample429.headers)}`);

  // Setelah A kena 429, akun B harus tetap 200 (limiter per pengguna terpisah)
  const resB = await fetch(`${BASE_URL}/api/profile`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(resB.status, 200, `Expected Account B to remain 200, got ${resB.status}`);
  console.log(`LULUS C3 isolasi limiter: setelah A kena 429, GET /api/profile Akun B -> HTTP ${resB.status}.`);

  console.log('Menunggu 65 detik setelah C3 agar rate limit pulih...');
  await sleep(65000);

  // C4: JSON rusak, rute tak dikenal, token palsu
  const badJsonRes = await fetch(`${BASE_URL}/api/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json',
    },
    body: '{bad-json',
  });
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonRes.status, 400);
  assert.equal(badJsonBody.success, false);
  assert.equal('stack' in (badJsonBody.error || {}), false);

  const notFoundRes = await fetch(`${BASE_URL}/api/rute-tidak-ada`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  const notFoundBody = await notFoundRes.json();
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundBody.success, false);
  assert.equal(notFoundBody.error.code, 'NOT_FOUND');
  assert.equal('stack' in notFoundBody.error, false);

  const fakeTokenRes = await fetch(`${BASE_URL}/api/profile`, {
    headers: { Authorization: 'Bearer fake.invalid.token' },
  });
  const fakeTokenBody = await fakeTokenRes.json();
  assert.equal(fakeTokenRes.status, 401);
  assert.equal(fakeTokenBody.success, false);
  assert.equal(fakeTokenBody.error.code, 'UNAUTHORIZED');
  assert.equal('stack' in fakeTokenBody.error, false);
  console.log(
    `LULUS C4: JSON rusak (${badJsonRes.status}), 404 (${notFoundRes.status} ${notFoundBody.error.code}), token palsu (${fakeTokenRes.status} ${fakeTokenBody.error.code}) tanpa stack trace.`
  );

  // C5: GET /api/config (hanya nama field dan 15 karakter pertama nilai)
  const cfgRes = await fetch(`${BASE_URL}/api/config`);
  const cfgBody = await cfgRes.json();
  assert.equal(cfgRes.status, 200);
  assert.equal(cfgBody.success, true);
  const preview = {};
  for (const [k, v] of Object.entries(cfgBody.data || {})) {
    preview[k] = String(v).slice(0, 15);
  }
  console.log(`LULUS C5: GET /api/config fields=${JSON.stringify(preview)}`);
}

run().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
