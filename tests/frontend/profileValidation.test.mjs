import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDisplayName } from '../../frontend/js/utils/profileValidation.js';

test('validateDisplayName: trim, kosong ditolak, >80 ditolak, 1-80 diterima', () => {
  assert.equal(validateDisplayName('').valid, false);
  assert.equal(validateDisplayName('   ').valid, false);
  assert.equal(validateDisplayName('a'.repeat(81)).valid, false);

  const ok = validateDisplayName(`  ${'a'.repeat(80)}  `);
  assert.equal(ok.valid, true);
  assert.equal(ok.value.length, 80);
});
