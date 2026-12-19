const STATUS_LABELS = Object.freeze({
  pending: 'Belum dikerjakan',
  in_progress: 'Sedang dikerjakan',
  completed: 'Selesai',
});

const PRIORITY_LABELS = Object.freeze({
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
});

const CATEGORY_LABELS = Object.freeze({
  akademik: 'Akademik',
  pekerjaan: 'Pekerjaan',
  personal: 'Personal',
  lainnya: 'Lainnya',
});

export function createStatusBadge(status) {
  const badge = document.createElement('span');
  badge.className = `badge badge-status-${status || 'pending'}`;
  badge.textContent = STATUS_LABELS[status] || STATUS_LABELS.pending;
  return badge;
}

export function createPriorityBadge(priority) {
  const badge = document.createElement('span');
  badge.className = `badge badge-priority-${priority || 'medium'}`;
  badge.textContent = PRIORITY_LABELS[priority] || PRIORITY_LABELS.medium;
  return badge;
}

export function createCategoryBadge(category) {
  const badge = document.createElement('span');
  badge.className = 'badge badge-category';
  badge.textContent = CATEGORY_LABELS[category] || CATEGORY_LABELS.lainnya;
  return badge;
}
