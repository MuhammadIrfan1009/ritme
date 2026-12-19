import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3999';

test('GET /favicon.ico -> 200 dengan Content-Type ikon & Cache-Control 7 hari', async () => {
  const res = await fetch(`${BASE_URL}/favicon.ico`);
  assert.equal(res.status, 200);
  const ct = res.headers.get('content-type') || '';
  assert.ok(/image\/(x-icon|vnd\.microsoft\.icon)/i.test(ct), `Unexpected content-type: ${ct}`);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=604800');
});

test('GET /assets/icons/favicon.svg -> 200 image/svg+xml & Cache-Control 7 hari', async () => {
  const res = await fetch(`${BASE_URL}/assets/icons/favicon.svg`);
  assert.equal(res.status, 200);
  const ct = res.headers.get('content-type') || '';
  assert.ok(ct.includes('image/svg+xml'), `Unexpected content-type: ${ct}`);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=604800');
});

test('GET /assets/icons/tidak-ada.png -> 404 bukan HTML', async () => {
  const res = await fetch(`${BASE_URL}/assets/icons/tidak-ada.png`);
  assert.equal(res.status, 404);
  const ct = res.headers.get('content-type') || '';
  assert.equal(ct.includes('text/html'), false, `Should not return HTML: ${ct}`);
});
