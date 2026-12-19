import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProgressSummary,
  computeSummaryCounts,
  countCompletedThisWeek,
  formatGreeting,
  formatUpcomingDateParts,
  getFocusTasks,
  getLatestInProgressTask,
  getOverdueDays,
  getUpcomingTasks,
  getWeekBoundsMondayToSunday,
  normalizeCategory,
} from '../../frontend/js/pages/dashboardModel.js';
import { hourInTimezone, todayInTimezone } from '../../frontend/js/utils/date.js';

describe('dashboardModel', () => {
  it('formats greeting by hour and first word of display_name', () => {
    assert.equal(formatGreeting(4, 'Irfan Hakim'), 'Selamat pagi, Irfan');
    assert.equal(formatGreeting(10, 'Siti'), 'Selamat pagi, Siti');
    assert.equal(formatGreeting(11, 'Budi Santoso'), 'Selamat siang, Budi');
    assert.equal(formatGreeting(15, 'Ani'), 'Selamat sore, Ani');
    assert.equal(formatGreeting(21, 'Rina'), 'Selamat malam, Rina');
    assert.equal(formatGreeting(2, ''), 'Selamat malam');
    assert.equal(formatGreeting(8, null), 'Selamat pagi');
  });

  it('handles timezones across day boundaries (Jakarta, Makassar, Kiritimati, Los Angeles)', () => {
    const instant = new Date('2026-12-19T16:30:00Z');
    assert.equal(todayInTimezone('Asia/Jakarta', instant), '2026-12-19');
    assert.equal(hourInTimezone('Asia/Jakarta', instant), 23);
    assert.equal(todayInTimezone('Asia/Makassar', instant), '2026-12-20');
    assert.equal(hourInTimezone('Asia/Makassar', instant), 0);
    assert.equal(todayInTimezone('Pacific/Kiritimati', instant), '2026-12-20');
    assert.equal(todayInTimezone('America/Los_Angeles', instant), '2026-12-19');
  });

  it('computes Monday-Sunday week bounds across month, year, and leap year Feb 29', () => {
    assert.deepEqual(getWeekBoundsMondayToSunday('2026-12-19'), {
      start: '2026-12-14',
      end: '2026-12-20',
    });
    // Year boundary: 2026-01-01 (Thursday) -> Mon 2025-12-29 .. Sun 2026-01-04
    assert.deepEqual(getWeekBoundsMondayToSunday('2026-01-01'), {
      start: '2025-12-29',
      end: '2026-01-04',
    });
    // Leap year Feb 29, 2024 (Thursday) -> Mon 2024-02-26 .. Sun 2024-03-03
    assert.deepEqual(getWeekBoundsMondayToSunday('2024-02-29'), {
      start: '2024-02-26',
      end: '2024-03-03',
    });
  });

  it('filters and sorts Focus tasks (overdue asc -> in_progress -> priority -> created_at, max 5, no null due_date)', () => {
    const today = '2026-12-19';
    const tasks = [
      { id: 'no-date', title: 'No Date', status: 'pending', priority: 'high', due_date: null, created_at: '2026-12-01' },
      { id: 'future', title: 'Future', status: 'pending', priority: 'high', due_date: '2026-12-20', created_at: '2026-12-01' },
      { id: 'done', title: 'Done', status: 'completed', priority: 'high', due_date: '2026-12-19', created_at: '2026-12-01' },
      { id: 'today-low', title: 'Today Low', status: 'pending', priority: 'low', due_date: '2026-12-19', created_at: '2026-12-01' },
      { id: 'today-high-1', title: 'Today High 1', status: 'pending', priority: 'high', due_date: '2026-12-19', created_at: '2026-12-01' },
      { id: 'today-high-2', title: 'Today High 2', status: 'pending', priority: 'high', due_date: '2026-12-19', created_at: '2026-12-02' },
      { id: 'today-prog', title: 'Today Prog', status: 'in_progress', priority: 'low', due_date: '2026-12-19', created_at: '2026-12-03' },
      { id: 'over-2', title: 'Over 2', status: 'pending', priority: 'low', due_date: '2026-12-17', created_at: '2026-12-01' },
      { id: 'over-1', title: 'Over 1', status: 'pending', priority: 'high', due_date: '2026-12-18', created_at: '2026-12-01' },
    ];

    const focus = getFocusTasks(tasks, today, 5);
    assert.equal(focus.totalCount, 6);
    assert.equal(focus.overdueCount, 2);
    assert.equal(focus.dueTodayCount, 4);
    assert.deepEqual(
      focus.items.map((t) => t.id),
      ['over-2', 'over-1', 'today-prog', 'today-high-1', 'today-high-2']
    );
    assert.equal(getOverdueDays('2026-12-17', today), 2);
  });

  it('selects Upcoming tasks (due_date > today, max 4, excludes null due_date)', () => {
    const today = '2026-12-19';
    const tasks = [
      { id: 'u0', status: 'pending', priority: 'high', due_date: null, created_at: '2026-12-01' },
      { id: 'u1', status: 'pending', priority: 'low', due_date: '2026-12-20', created_at: '2026-12-01' },
      { id: 'u2', status: 'pending', priority: 'high', due_date: '2026-12-20', created_at: '2026-12-02' },
      { id: 'u3', status: 'pending', priority: 'medium', due_date: '2026-12-21', created_at: '2026-12-01' },
      { id: 'u4', status: 'pending', priority: 'low', due_date: '2026-12-22', created_at: '2026-12-01' },
      { id: 'u5', status: 'pending', priority: 'high', due_date: '2026-12-25', created_at: '2026-12-01' },
    ];
    const upcoming = getUpcomingTasks(tasks, today, 4);
    assert.deepEqual(
      upcoming.map((t) => t.id),
      ['u2', 'u1', 'u3', 'u4']
    );
    assert.deepEqual(formatUpcomingDateParts('2026-12-19'), {
      topLabel: 'SAB · DES',
      dayNumber: '19',
    });
  });

  it('handles empty list, all completed, total = 0, and unknown category', () => {
    assert.equal(normalizeCategory('unknown_cat'), 'lainnya');
    const emptyProg = computeProgressSummary(
      { total: 0, by_status: { completed: 0 }, by_category: {} },
      [],
      0
    );
    assert.equal(emptyProg.total, 0);
    assert.equal(emptyProg.percent, 0);

    const allDoneProg = computeProgressSummary(
      {
        total: 3,
        by_status: { pending: 0, in_progress: 0, completed: 3 },
        by_category: { akademik: 2, pekerjaan: 1, personal: 0, lainnya: 0 },
      },
      [],
      0
    );
    assert.equal(allDoneProg.percent, 100);
    assert.equal(allDoneProg.categories[0].done, 2);
    assert.equal(allDoneProg.categories[1].done, 1);
  });

  it('counts completed tasks this week and picks latest in_progress task', () => {
    const completed = [
      { id: 'c1', status: 'completed', completed_at: '2026-12-14T01:00:00Z' },
      { id: 'c2', status: 'completed', completed_at: '2026-12-13T10:00:00Z' },
    ];
    assert.equal(countCompletedThisWeek(completed, '2026-12-19', 'Asia/Jakarta'), 1);

    const counts = computeSummaryCounts({
      stats: { due_today: 1, overdue: 2, by_status: { in_progress: 2 } },
      incompleteTasks: [
        { id: '1', status: 'in_progress', priority: 'high', due_date: '2026-12-20', updated_at: '2026-12-19T08:00:00Z' },
        { id: '2', status: 'in_progress', priority: 'low', due_date: null, updated_at: '2026-12-19T10:00:00Z' },
      ],
      incompleteTotal: 2,
      completedTasks: completed,
      completedTotal: 2,
      today: '2026-12-19',
      tz: 'Asia/Jakarta',
    });
    assert.equal(counts.todayCount, 1);
    assert.equal(counts.upcomingCount, 1);
    assert.equal(counts.highPriorityCount, 1);
    assert.equal(counts.completedThisWeekCount, 1);

    const latest = getLatestInProgressTask([
      { id: '1', status: 'in_progress', updated_at: '2026-12-19T08:00:00Z' },
      { id: '2', status: 'in_progress', updated_at: '2026-12-19T10:00:00Z' },
    ]);
    assert.equal(latest.task.id, '2');
    assert.equal(latest.extraCount, 1);
  });
});
