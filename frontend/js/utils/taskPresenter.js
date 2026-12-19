import { dayDiff, formatTanggal } from './date.js';

export const CATEGORY_LABELS = Object.freeze({
  akademik: 'Akademik',
  pekerjaan: 'Pekerjaan',
  personal: 'Personal',
  lainnya: 'Lainnya',
});

export const PRIORITY_LABELS = Object.freeze({
  low: 'Prioritas rendah',
  medium: 'Prioritas sedang',
  high: 'Prioritas tinggi',
});

export const PRIORITY_SHORT_LABELS = Object.freeze({
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
});

export const STATUS_LABELS = Object.freeze({
  pending: 'Belum dikerjakan',
  in_progress: 'Sedang dikerjakan',
  completed: 'Selesai',
});

export const SORT_LABELS = Object.freeze({
  due_date: 'Tenggat',
  priority: 'Prioritas',
  created_at: 'Terbaru dibuat',
  completed_at: 'Terbaru selesai',
});

export function isTaskOverdue(dueDate, today, status) {
  if (!dueDate || !today || status === 'completed') {
    return false;
  }
  const diff = dayDiff(dueDate, today);
  return diff !== null && diff < 0;
}

export function formatDueDateLabel(dueDate, today, status) {
  if (!dueDate) return null;

  const diffDays = today ? dayDiff(dueDate, today) : null;
  if (diffDays === null) {
    const formatted = formatTanggal(dueDate);
    return formatted ? { text: formatted, isOverdue: false } : null;
  }

  const overdue = status !== 'completed' && diffDays < 0;

  if (diffDays === 0) return { text: 'Hari ini', isOverdue: false };
  if (diffDays === 1) return { text: 'Besok', isOverdue: false };
  if (diffDays === -1) {
    return { text: overdue ? 'Terlambat 1 hari' : 'Kemarin', isOverdue: overdue };
  }
  if (diffDays < -1) {
    return {
      text: overdue ? `Terlambat ${Math.abs(diffDays)} hari` : formatTanggal(dueDate),
      isOverdue: overdue,
    };
  }

  return { text: formatTanggal(dueDate), isOverdue: false };
}

/**
 * Formats completed_at timestamp relative to today ('YYYY-MM-DD').
 */
export function formatCompletedRelative(completedAt, today) {
  if (!completedAt) return 'Selesai';
  const datePart = String(completedAt).slice(0, 10);
  const diff = today ? dayDiff(datePart, today) : null;
  if (diff === 0) return 'Selesai hari ini';
  if (diff === -1) return 'Selesai kemarin';
  if (diff !== null && diff < -1 && diff >= -7) {
    return `Selesai ${Math.abs(diff)} hari lalu`;
  }
  const formatted = formatTanggal(datePart);
  return formatted ? `Selesai ${formatted}` : 'Selesai';
}

export function getCategoryLabel(category) {
  return CATEGORY_LABELS[category] || CATEGORY_LABELS.lainnya;
}

export function getPriorityLabel(priority) {
  return PRIORITY_LABELS[priority] || PRIORITY_LABELS.medium;
}

export function getStatusLabel(status) {
  return STATUS_LABELS[status] || STATUS_LABELS.pending;
}

export function buildTaskListQuery(filterState = {}, page = 1, limit = 20) {
  const query = {
    page,
    limit,
    sort: filterState.sort || 'created_at',
    order: filterState.order || 'desc',
  };

  if (filterState.q && filterState.q.trim()) {
    query.q = filterState.q.trim();
  }
  if (Array.isArray(filterState.status) && filterState.status.length > 0) {
    query.status = filterState.status.join(',');
  } else if (typeof filterState.status === 'string' && filterState.status.trim()) {
    query.status = filterState.status.trim();
  }
  if (filterState.category) {
    query.category = filterState.category;
  }
  if (filterState.priority) {
    query.priority = filterState.priority;
  }
  if (filterState.due_from) {
    query.due_from = filterState.due_from;
  }
  if (filterState.due_to) {
    query.due_to = filterState.due_to;
  }

  return query;
}
