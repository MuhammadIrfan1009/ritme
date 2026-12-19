import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCalendarDate,
  validateTaskInput,
} from '../../frontend/js/utils/taskValidation.js';

test('validateTaskInput: judul kosong atau >150 karakter ditolak', () => {
  const empty = validateTaskInput({ title: '   ' });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.title);

  const tooLong = validateTaskInput({ title: 'a'.repeat(151) });
  assert.equal(tooLong.valid, false);
  assert.ok(tooLong.errors.title);

  const exact150 = validateTaskInput({ title: `  ${'a'.repeat(150)}  ` });
  assert.equal(exact150.valid, true);
  assert.equal(exact150.data.title.length, 150);
});

test('validateTaskInput: deskripsi >2000 ditolak dan kosong dinormalisasi ke null', () => {
  const tooLong = validateTaskInput({ title: 'Valid', description: 'b'.repeat(2001) });
  assert.equal(tooLong.valid, false);
  assert.ok(tooLong.errors.description);

  const emptyDesc = validateTaskInput({ title: 'Valid', description: '   ' });
  assert.equal(emptyDesc.valid, true);
  assert.equal(emptyDesc.data.description, null);
});

test('validateTaskInput & isValidCalendarDate: tanggal tidak valid ditolak dan kosong menjadi null', () => {
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('2024-02-29'), true);
  assert.equal(isValidCalendarDate('2025-02-29'), false);

  const badDate = validateTaskInput({ title: 'Valid', due_date: '2026-02-30' });
  assert.equal(badDate.valid, false);
  assert.ok(badDate.errors.due_date);

  const emptyDate = validateTaskInput({ title: 'Valid', due_date: '' });
  assert.equal(emptyDate.valid, true);
  assert.equal(emptyDate.data.due_date, null);
});
