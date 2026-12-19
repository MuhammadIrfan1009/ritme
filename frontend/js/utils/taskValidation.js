export const TASK_CATEGORIES = Object.freeze(['akademik', 'pekerjaan', 'personal', 'lainnya']);
export const TASK_PRIORITIES = Object.freeze(['low', 'medium', 'high']);
export const TASK_STATUSES = Object.freeze(['pending', 'in_progress', 'completed']);

export function isValidCalendarDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return false;
  }
  const [year, month, day] = val.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates and normalizes task form input matching backend Zod schemas.
 * Returns { valid, errors, data }.
 */
export function validateTaskInput(input = {}) {
  const errors = {};

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    errors.title = 'Judul wajib diisi.';
  } else if (title.length > 150) {
    errors.title = 'Judul maksimal 150 karakter.';
  }

  let description = null;
  if (typeof input.description === 'string') {
    const trimmedDesc = input.description.trim();
    if (trimmedDesc.length > 2000) {
      errors.description = 'Deskripsi maksimal 2000 karakter.';
    } else if (trimmedDesc.length > 0) {
      description = trimmedDesc;
    }
  } else if (input.description !== undefined && input.description !== null) {
    errors.description = 'Deskripsi tidak valid.';
  }

  const category = input.category ?? 'lainnya';
  if (!TASK_CATEGORIES.includes(category)) {
    errors.category = 'Kategori tidak valid.';
  }

  const priority = input.priority ?? 'medium';
  if (!TASK_PRIORITIES.includes(priority)) {
    errors.priority = 'Prioritas tidak valid.';
  }

  const status = input.status ?? 'pending';
  if (!TASK_STATUSES.includes(status)) {
    errors.status = 'Status tidak valid.';
  }

  let dueDate = null;
  if (typeof input.due_date === 'string') {
    const trimmedDate = input.due_date.trim();
    if (trimmedDate.length > 0) {
      if (!isValidCalendarDate(trimmedDate)) {
        errors.due_date = 'Tanggal jatuh tempo tidak valid.';
      } else {
        dueDate = trimmedDate;
      }
    }
  } else if (input.due_date !== undefined && input.due_date !== null) {
    errors.due_date = 'Tanggal jatuh tempo tidak valid.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      description,
      category,
      priority,
      status,
      due_date: dueDate,
    },
  };
}
