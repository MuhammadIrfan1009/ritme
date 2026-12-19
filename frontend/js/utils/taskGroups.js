import { dayDiff } from './date.js';

/**
 * Groups upcoming tasks (due_date > today) into:
 * - besok (today + 1)
 * - minggu_ini (today + 2 .. today + 7)
 * - nanti (> today + 7)
 * Tasks without due_date or due_date <= today are excluded.
 * Empty groups are omitted; fixed group order is preserved.
 */
export function groupUpcoming(tasks = [], today) {
  const buckets = {
    besok: [],
    minggu_ini: [],
    nanti: [],
  };

  for (const task of tasks) {
    if (!task?.due_date) continue;
    const diff = dayDiff(task.due_date, today);
    if (diff === null || diff <= 0) continue;

    if (diff === 1) {
      buckets.besok.push(task);
    } else if (diff <= 7) {
      buckets.minggu_ini.push(task);
    } else {
      buckets.nanti.push(task);
    }
  }

  const defs = [
    { key: 'besok', baseLabel: 'Besok' },
    { key: 'minggu_ini', baseLabel: 'Minggu ini' },
    { key: 'nanti', baseLabel: 'Nanti' },
  ];

  const groups = [];
  for (const def of defs) {
    const items = buckets[def.key];
    if (items.length > 0) {
      groups.push({
        key: def.key,
        label: `${def.baseLabel} (${items.length})`,
        tasks: items,
      });
    }
  }

  return groups;
}

/**
 * Partitions Today's tasks into unfinished (belumSelesai) and completed (selesai).
 */
export function partitionToday(tasks = []) {
  const belumSelesai = [];
  const selesai = [];

  for (const task of tasks) {
    if (task?.status === 'completed') {
      selesai.push(task);
    } else {
      belumSelesai.push(task);
    }
  }

  return { belumSelesai, selesai };
}
