import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupUpcoming,
  partitionToday,
} from '../../frontend/js/utils/taskGroups.js';

test('groupUpcoming: batas today+1, today+7, today+8, dan tanpa due_date tidak muncul', () => {
  const today = '2026-12-19';
  const tasks = [
    { id: '0', title: 'Tanpa tenggat', due_date: null },
    { id: 'past', title: 'Kemarin', due_date: '2026-12-18' },
    { id: 'today', title: 'Hari ini', due_date: '2026-12-19' },
    { id: 't1', title: 'Besok', due_date: '2026-12-20' },
    { id: 't2', title: 'Lusa', due_date: '2026-12-21' },
    { id: 't7', title: 'Hari ke-7', due_date: '2026-12-26' },
    { id: 't8', title: 'Hari ke-8', due_date: '2026-12-27' },
  ];

  const groups = groupUpcoming(tasks, today);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].key, 'besok');
  assert.equal(groups[0].label, 'Besok (1)');
  assert.deepEqual(groups[0].tasks.map((t) => t.id), ['t1']);

  assert.equal(groups[1].key, 'minggu_ini');
  assert.equal(groups[1].label, 'Minggu ini (2)');
  assert.deepEqual(groups[1].tasks.map((t) => t.id), ['t2', 't7']);

  assert.equal(groups[2].key, 'nanti');
  assert.equal(groups[2].label, 'Nanti (1)');
  assert.deepEqual(groups[2].tasks.map((t) => t.id), ['t8']);
});

test('groupUpcoming: grup kosong tidak ditampilkan', () => {
  const groups = groupUpcoming([{ id: 't8', title: 'Nanti', due_date: '2026-12-30' }], '2026-12-19');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].key, 'nanti');
});

test('partitionToday: memisahkan belumSelesai dan selesai', () => {
  const res = partitionToday([
    { id: '1', status: 'pending' },
    { id: '2', status: 'completed' },
    { id: '3', status: 'in_progress' },
  ]);
  assert.deepEqual(res.belumSelesai.map((t) => t.id), ['1', '3']);
  assert.deepEqual(res.selesai.map((t) => t.id), ['2']);
});
