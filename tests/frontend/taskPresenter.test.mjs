import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTaskListQuery,
  formatDueDateLabel,
  isTaskOverdue,
} from '../../frontend/js/utils/taskPresenter.js';

test('formatDueDateLabel: hari ini, besok, kemarin, terlambat N hari', () => {
  const today = '2026-12-19';

  assert.deepEqual(formatDueDateLabel('2026-12-19', today, 'pending'), {
    text: 'Hari ini',
    isOverdue: false,
  });

  assert.deepEqual(formatDueDateLabel('2026-12-20', today, 'pending'), {
    text: 'Besok',
    isOverdue: false,
  });

  assert.deepEqual(formatDueDateLabel('2026-12-18', today, 'pending'), {
    text: 'Terlambat 1 hari',
    isOverdue: true,
  });

  assert.deepEqual(formatDueDateLabel('2026-12-15', today, 'in_progress'), {
    text: 'Terlambat 4 hari',
    isOverdue: true,
  });

  assert.equal(formatDueDateLabel(null, today, 'pending'), null);
});

test('formatDueDateLabel: tugas selesai tidak pernah terlambat', () => {
  const today = '2026-12-19';

  const yesterdayDone = formatDueDateLabel('2026-12-18', today, 'completed');
  assert.equal(yesterdayDone.text, 'Kemarin');
  assert.equal(yesterdayDone.isOverdue, false);

  const olderDone = formatDueDateLabel('2026-12-15', today, 'completed');
  assert.equal(olderDone.isOverdue, false);
  assert.ok(!olderDone.text.includes('Terlambat'));

  assert.equal(isTaskOverdue('2026-12-15', today, 'completed'), false);
  assert.equal(isTaskOverdue('2026-12-15', today, 'pending'), true);
});

test('formatDueDateLabel: batas tengah malam & pergantian bulan/tahun tetap akurat', () => {
  assert.deepEqual(formatDueDateLabel('2027-01-01', '2026-12-31', 'pending'), {
    text: 'Besok',
    isOverdue: false,
  });
  assert.deepEqual(formatDueDateLabel('2026-12-31', '2027-01-01', 'pending'), {
    text: 'Terlambat 1 hari',
    isOverdue: true,
  });
});

test('buildTaskListQuery: membentuk query dari state filter', () => {
  const q1 = buildTaskListQuery(
    { q: '  laporan  ', status: 'pending', category: 'akademik', priority: 'high', sort: 'due_date', order: 'asc' },
    2,
    20
  );
  assert.deepEqual(q1, {
    page: 2,
    limit: 20,
    sort: 'due_date',
    order: 'asc',
    q: 'laporan',
    status: 'pending',
    category: 'akademik',
    priority: 'high',
  });

  const q2 = buildTaskListQuery({ q: '   ', status: '', sort: 'created_at', order: 'desc' }, 1, 20);
  assert.deepEqual(q2, {
    page: 1,
    limit: 20,
    sort: 'created_at',
    order: 'desc',
  });

  const q3 = buildTaskListQuery(
    {
      status: ['pending', 'in_progress'],
      due_from: '2026-12-20',
      due_to: '2026-12-27',
      sort: 'completed_at',
      order: 'desc',
    },
    1,
    50
  );
  assert.deepEqual(q3, {
    page: 1,
    limit: 50,
    sort: 'completed_at',
    order: 'desc',
    status: 'pending,in_progress',
    due_from: '2026-12-20',
    due_to: '2026-12-27',
  });
});
