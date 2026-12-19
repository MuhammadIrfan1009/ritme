import { addDays, dayDiff, greetingForHour, todayInTimezone } from '../utils/date.js';

const PRIORITY_WEIGHT = Object.freeze({
  high: 3,
  medium: 2,
  low: 1,
});

const CATEGORY_ORDER = Object.freeze(['akademik', 'pekerjaan', 'personal', 'lainnya']);

const WEEKDAY_SHORT_ID = Object.freeze(['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'Jum'.toUpperCase(), 'SAB']);
const MONTH_SHORT_ID = Object.freeze([
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'AGU',
  'SEP',
  'OKT',
  'NOV',
  'DES',
]);

function parseIsoUtcDate(isoDate) {
  if (typeof isoDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

export function normalizeCategory(category) {
  return CATEGORY_ORDER.includes(category) ? category : 'lainnya';
}

export function formatGreeting(hour, displayName) {
  const base = greetingForHour(hour);
  const trimmed = typeof displayName === 'string' ? displayName.trim() : '';
  if (!trimmed) return base;
  const firstWord = trimmed.split(/\s+/)[0];
  return firstWord ? `${base}, ${firstWord}` : base;
}

export function getWeekBoundsMondayToSunday(today) {
  const dt = parseIsoUtcDate(today);
  if (!dt) return { start: today, end: today };
  const utcDay = dt.getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = utcDay === 0 ? 6 : utcDay - 1;
  const start = addDays(today, -offsetFromMonday);
  const end = addDays(start, 6);
  return { start, end };
}

export function toLocalDateInTimezone(timestamp, tz = 'Asia/Jakarta') {
  if (!timestamp) return '';
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return typeof timestamp === 'string' ? timestamp.slice(0, 10) : '';
  }
  return todayInTimezone(tz, parsed);
}

export function countCompletedThisWeek(completedTasks = [], today, tz = 'Asia/Jakarta') {
  const { start, end } = getWeekBoundsMondayToSunday(today);
  let count = 0;
  for (const task of completedTasks) {
    if (!task || task.status !== 'completed' || !task.completed_at) continue;
    const localDay = toLocalDateInTimezone(task.completed_at, tz);
    if (localDay && localDay >= start && localDay <= end) {
      count += 1;
    }
  }
  return count;
}

function comparePriorityDesc(a, b) {
  const wa = PRIORITY_WEIGHT[a?.priority] || PRIORITY_WEIGHT.medium;
  const wb = PRIORITY_WEIGHT[b?.priority] || PRIORITY_WEIGHT.medium;
  return wb - wa;
}

function compareCreatedAsc(a, b) {
  const ta = a?.created_at || '';
  const tb = b?.created_at || '';
  if (ta < tb) return -1;
  if (ta > tb) return 1;
  return String(a?.id || '').localeCompare(String(b?.id || ''));
}

export function getFocusTasks(incompleteTasks = [], today, limit = 5) {
  const overdue = [];
  const dueToday = [];

  for (const task of incompleteTasks) {
    if (!task || task.status === 'completed' || !task.due_date) continue;
    const diff = dayDiff(task.due_date, today);
    if (diff === null) continue;
    if (diff < 0) {
      overdue.push(task);
    } else if (diff === 0) {
      dueToday.push(task);
    }
  }

  const combined = [...overdue, ...dueToday];
  combined.sort((a, b) => {
    const aOverdue = a.due_date < today;
    const bOverdue = b.due_date < today;
    if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;

    if (aOverdue && bOverdue && a.due_date !== b.due_date) {
      return a.due_date < b.due_date ? -1 : 1;
    }

    const aProg = a.status === 'in_progress' ? 0 : 1;
    const bProg = b.status === 'in_progress' ? 0 : 1;
    if (aProg !== bProg) return aProg - bProg;

    const prioCmp = comparePriorityDesc(a, b);
    if (prioCmp !== 0) return prioCmp;

    return compareCreatedAsc(a, b);
  });

  return {
    items: combined.slice(0, limit),
    totalCount: combined.length,
    overdueCount: overdue.length,
    dueTodayCount: dueToday.length,
  };
}

export function getUpcomingTasks(incompleteTasks = [], today, limit = 4) {
  const upcoming = [];
  for (const task of incompleteTasks) {
    if (!task || task.status === 'completed' || !task.due_date) continue;
    const diff = dayDiff(task.due_date, today);
    if (diff !== null && diff > 0) {
      upcoming.push(task);
    }
  }

  upcoming.sort((a, b) => {
    if (a.due_date !== b.due_date) {
      return a.due_date < b.due_date ? -1 : 1;
    }
    const prioCmp = comparePriorityDesc(a, b);
    if (prioCmp !== 0) return prioCmp;
    return compareCreatedAsc(a, b);
  });

  return upcoming.slice(0, limit);
}

export function formatUpcomingDateParts(isoDate) {
  const dt = parseIsoUtcDate(isoDate);
  if (!dt) return { topLabel: '', dayNumber: '' };
  const weekday = WEEKDAY_SHORT_ID[dt.getUTCDay()];
  const month = MONTH_SHORT_ID[dt.getUTCMonth()];
  const day = String(dt.getUTCDate());
  return {
    topLabel: `${weekday} · ${month}`,
    dayNumber: day,
  };
}

export function getOverdueDays(dueDate, today) {
  const diff = dayDiff(dueDate, today);
  if (diff === null || diff >= 0) return 0;
  return Math.abs(diff);
}

export function computeProgressSummary(stats, incompleteTasks = [], incompleteTotal = 0) {
  const total = Number(stats?.total) || 0;
  const completed = Number(stats?.by_status?.completed) || 0;
  const percent = total > 0 ? Math.round((100 * completed) / total) : 0;

  let categories = null;
  if (incompleteTotal <= incompleteTasks.length) {
    const incompleteByCat = {
      akademik: 0,
      pekerjaan: 0,
      personal: 0,
      lainnya: 0,
    };
    for (const task of incompleteTasks) {
      if (!task || task.status === 'completed') continue;
      const key = normalizeCategory(task.category);
      incompleteByCat[key] += 1;
    }

    categories = CATEGORY_ORDER.map((key) => {
      const catTotal = Number(stats?.by_category?.[key]) || 0;
      const catDone = Math.max(0, catTotal - incompleteByCat[key]);
      const catPercent = catTotal > 0 ? Math.round((100 * catDone) / catTotal) : 0;
      return {
        key,
        done: catDone,
        total: catTotal,
        percent: catPercent,
      };
    });
  }

  return {
    total,
    completed,
    percent,
    categories,
  };
}

export function computeSummaryCounts({
  stats,
  incompleteTasks = [],
  incompleteTotal = 0,
  completedTasks = [],
  completedTotal = 0,
  today,
  tz = 'Asia/Jakarta',
}) {
  const hasAllIncomplete = incompleteTotal <= incompleteTasks.length;
  const hasAllCompleted = completedTotal <= completedTasks.length;

  let upcomingCount = null;
  let highPriorityCount = null;
  if (hasAllIncomplete) {
    upcomingCount = 0;
    highPriorityCount = 0;
    for (const task of incompleteTasks) {
      if (!task || task.status === 'completed') continue;
      if (task.priority === 'high') highPriorityCount += 1;
      if (task.due_date && task.due_date > today) upcomingCount += 1;
    }
  }

  const completedThisWeekCount = hasAllCompleted
    ? countCompletedThisWeek(completedTasks, today, tz)
    : null;

  return {
    todayCount: Number(stats?.due_today) || 0,
    upcomingCount,
    overdueCount: Number(stats?.overdue) || 0,
    highPriorityCount,
    inProgressCount: Number(stats?.by_status?.in_progress) || 0,
    completedThisWeekCount,
  };
}

export function getLatestInProgressTask(incompleteTasks = []) {
  const inProgress = incompleteTasks.filter((t) => t && t.status === 'in_progress');
  if (inProgress.length === 0) {
    return { task: null, extraCount: 0 };
  }

  inProgress.sort((a, b) => {
    const ua = a.updated_at || a.created_at || '';
    const ub = b.updated_at || b.created_at || '';
    if (ua > ub) return -1;
    if (ua < ub) return 1;
    return 0;
  });

  return {
    task: inProgress[0],
    extraCount: Math.max(0, inProgress.length - 1),
  };
}
