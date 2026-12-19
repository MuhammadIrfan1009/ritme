export function calcStatPercent(count, total) {
  const safeTotal = Number(total) || 0;
  const safeCount = Number(count) || 0;
  if (safeTotal <= 0 || safeCount <= 0) {
    return 0;
  }
  return Math.round((100 * safeCount) / safeTotal);
}

const STATUS_BAR_DEFS = [
  { key: 'pending', label: 'Belum dikerjakan', toneClass: 'stat-bar-fill-tone-1' },
  { key: 'in_progress', label: 'Sedang dikerjakan', toneClass: 'stat-bar-fill-tone-2' },
  { key: 'completed', label: 'Selesai', toneClass: 'stat-bar-fill-tone-3' },
];

const CATEGORY_BAR_DEFS = [
  { key: 'akademik', label: 'Akademik', toneClass: 'stat-bar-fill-tone-1' },
  { key: 'pekerjaan', label: 'Pekerjaan', toneClass: 'stat-bar-fill-tone-2' },
  { key: 'personal', label: 'Personal', toneClass: 'stat-bar-fill-tone-3' },
  { key: 'lainnya', label: 'Lainnya', toneClass: 'stat-bar-fill-tone-4' },
];

export function buildStatsBars(stats = {}) {
  const total = Number(stats.total) || 0;
  const byStatus = stats.by_status || {};
  const byCategory = stats.by_category || {};

  const statusBars = STATUS_BAR_DEFS.map((def) => {
    const count = Number(byStatus[def.key]) || 0;
    return {
      key: def.key,
      label: def.label,
      count,
      percent: calcStatPercent(count, total),
      toneClass: def.toneClass,
    };
  });

  const categoryBars = CATEGORY_BAR_DEFS.map((def) => {
    const count = Number(byCategory[def.key]) || 0;
    return {
      key: def.key,
      label: def.label,
      count,
      percent: calcStatPercent(count, total),
      toneClass: def.toneClass,
    };
  });

  return { statusBars, categoryBars };
}
