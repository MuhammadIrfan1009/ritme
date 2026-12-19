import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPostMutationActions,
  getSubtaskProgress,
  sortSubtasks,
  validateSubtaskTitle,
} from '../../frontend/js/utils/subtaskHelpers.js';

test('getSubtaskProgress: nol subtugas, sebagian selesai, dan semua selesai', () => {
  assert.deepEqual(getSubtaskProgress([]), {
    done: 0,
    total: 0,
    percent: 0,
    label: '0/0',
  });

  assert.deepEqual(
    getSubtaskProgress([
      { id: '1', is_done: true },
      { id: '2', is_done: false },
      { id: '3', is_done: true },
    ]),
    {
      done: 2,
      total: 3,
      percent: 67,
      label: '2/3',
    }
  );
});

test('sortSubtasks: urut position naik lalu created_at naik saat position kembar', () => {
  const input = [
    { id: 'c', position: 2, created_at: '2026-12-19T10:00:00Z' },
    { id: 'b', position: 1, created_at: '2026-12-19T10:05:00Z' },
    { id: 'a', position: 1, created_at: '2026-12-19T10:01:00Z' },
    { id: 'd', position: 0, created_at: '2026-12-19T10:10:00Z' },
  ];
  const sorted = sortSubtasks(input);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['d', 'a', 'b', 'c']
  );
});

test('validateSubtaskTitle: trim, kosong ditolak, >150 ditolak', () => {
  assert.equal(validateSubtaskTitle('   ').valid, false);
  assert.equal(validateSubtaskTitle('x'.repeat(151)).valid, false);
  const ok = validateSubtaskTitle(`  ${'x'.repeat(150)}  `);
  assert.equal(ok.valid, true);
  assert.equal(ok.value.length, 150);
});

test('getPostMutationActions: sukses tetap emit walau modal sudah ditutup (alive=false); gagal tidak emit/rollback bila alive=false', () => {
  assert.deepEqual(getPostMutationActions({ succeeded: true, alive: false }), {
    emitChanged: true,
    updateUi: false,
    rollbackUi: false,
    notifyError: false,
  });

  assert.deepEqual(getPostMutationActions({ succeeded: true, alive: true }), {
    emitChanged: true,
    updateUi: true,
    rollbackUi: false,
    notifyError: false,
  });

  assert.deepEqual(getPostMutationActions({ succeeded: false, alive: false }), {
    emitChanged: false,
    updateUi: false,
    rollbackUi: false,
    notifyError: false,
  });

  assert.deepEqual(getPostMutationActions({ succeeded: false, alive: true }), {
    emitChanged: false,
    updateUi: false,
    rollbackUi: true,
    notifyError: true,
  });
});
