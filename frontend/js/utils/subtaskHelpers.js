export const MAX_SUBTASKS_PER_TASK = 50;

/**
 * Sorts subtasks by position ascending, then created_at ascending, then id.
 */
export function sortSubtasks(subtasks = []) {
  return [...subtasks].sort((a, b) => {
    const posA = Number(a?.position) || 0;
    const posB = Number(b?.position) || 0;
    if (posA !== posB) {
      return posA - posB;
    }

    const timeA = a?.created_at ? String(a.created_at) : '';
    const timeB = b?.created_at ? String(b.created_at) : '';
    if (timeA !== timeB) {
      return timeA < timeB ? -1 : 1;
    }

    const idA = a?.id ? String(a.id) : '';
    const idB = b?.id ? String(b.id) : '';
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  });
}

/**
 * Computes subtask progress { done, total, percent, label }.
 */
export function getSubtaskProgress(subtasks = []) {
  const total = Array.isArray(subtasks) ? subtasks.length : 0;
  if (total === 0) {
    return { done: 0, total: 0, percent: 0, label: '0/0' };
  }
  let done = 0;
  for (const item of subtasks) {
    if (item?.is_done) done += 1;
  }
  const percent = Math.round((100 * done) / total);
  return {
    done,
    total,
    percent,
    label: `${done}/${total}`,
  };
}

/**
 * Validates subtask title (1-150 chars after trim).
 */
export function validateSubtaskTitle(rawTitle) {
  const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (!title) {
    return { valid: false, error: 'Judul subtugas wajib diisi.', value: '' };
  }
  if (title.length > 150) {
    return { valid: false, error: 'Judul subtugas maksimal 150 karakter.', value: title };
  }
  return { valid: true, error: '', value: title };
}

/**
 * Pure decision helper determining post-mutation side effects.
 * On success, tasks:changed is always emitted even if the modal was closed (alive = false).
 * DOM/state updates, rollbacks, and error toasts only run while alive = true.
 */
export function getPostMutationActions({ succeeded, alive }) {
  if (succeeded) {
    return {
      emitChanged: true,
      updateUi: Boolean(alive),
      rollbackUi: false,
      notifyError: false,
    };
  }
  return {
    emitChanged: false,
    updateUi: false,
    rollbackUi: Boolean(alive),
    notifyError: Boolean(alive),
  };
}
