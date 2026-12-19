const FIELD_LABELS = Object.freeze({
  title: 'Judul',
  description: 'Deskripsi',
  category: 'Kategori',
  priority: 'Prioritas',
  status: 'Status',
  due_date: 'Tanggal jatuh tempo',
  subtasks: 'Subtask',
  is_done: 'Status selesai',
  display_name: 'Nama tampilan',
  timezone: 'Zona waktu',
  date: 'Tanggal',
  q: 'Kata kunci pencarian',
  sort: 'Urutan',
  order: 'Arah urutan',
  page: 'Halaman',
  limit: 'Batas data',
  due_from: 'Tanggal mulai',
  due_to: 'Tanggal akhir',
  id: 'ID',
});

const ERROR_MESSAGES = Object.freeze({
  UNAUTHORIZED: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
  TASK_NOT_FOUND: 'Tugas tidak ditemukan atau Anda tidak memiliki akses.',
  SUBTASK_NOT_FOUND: 'Subtask tidak ditemukan atau Anda tidak memiliki akses.',
  PROFILE_NOT_FOUND: 'Profil pengguna tidak ditemukan.',
  RATE_LIMIT_EXCEEDED: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
  NETWORK_ERROR: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
  INVALID_RESPONSE: 'Respons dari server tidak dapat dibaca.',
  CORS_FORBIDDEN: 'Permintaan ditolak oleh kebijakan keamanan asal (CORS).',
  DATABASE_ERROR: 'Terjadi gangguan pada basis data. Silakan coba lagi.',
  INTERNAL_SERVER_ERROR: 'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
});

const DEFAULT_ERROR_MESSAGE = 'Terjadi kesalahan yang tidak terduga. Silakan coba lagi.';

function formatValidationDetail(detail) {
  const rawField = detail?.field || '';
  const baseField = rawField.split('.')[0];
  const label = FIELD_LABELS[baseField] || FIELD_LABELS[rawField] || 'Input';
  const msg = String(detail?.message || '').toLowerCase();

  if (msg.includes('required') || msg.includes('cannot be empty')) {
    return `${label} wajib diisi.`;
  }
  if (msg.includes('at most 150')) {
    return `${label} maksimal 150 karakter.`;
  }
  if (msg.includes('at most 2000')) {
    return `${label} maksimal 2000 karakter.`;
  }
  if (msg.includes('at most 80')) {
    return `${label} maksimal 80 karakter.`;
  }
  if (msg.includes('at most 100')) {
    return `${label} maksimal 100 karakter.`;
  }
  if (msg.includes('valid calendar date') || msg.includes('yyyy-mm-dd')) {
    return `${label} harus berupa tanggal valid (YYYY-MM-DD).`;
  }
  if (msg.includes('valid uuid')) {
    return `${label} tidak valid.`;
  }
  if (msg.includes('exceed 20')) {
    return 'Maksimal 20 subtask dalam satu kali penambahan.';
  }
  if (msg.includes('exceed the limit of 50') || msg.includes('maximum 50')) {
    return 'Jumlah subtask per tugas maksimal 50.';
  }
  if (msg.includes('iana time zone')) {
    return 'Zona waktu tidak valid.';
  }
  if (msg.includes('cannot be after due_to')) {
    return 'Tanggal mulai tidak boleh melebihi tanggal akhir.';
  }
  return `${label} tidak valid.`;
}

/**
 * Maps an API/network error to a user-facing Indonesian message.
 * Never exposes raw English server messages.
 */
export function getErrorMessage(err) {
  if (!err) {
    return DEFAULT_ERROR_MESSAGE;
  }

  if (err.status === 429 || err.code === 'RATE_LIMIT_EXCEEDED') {
    return ERROR_MESSAGES.RATE_LIMIT_EXCEEDED;
  }

  if (err.code === 'VALIDATION_ERROR') {
    if (Array.isArray(err.details) && err.details.length > 0) {
      return err.details.map(formatValidationDetail).join(' ');
    }
    return 'Data yang dikirim tidak valid. Periksa kembali isian Anda.';
  }

  if (err.code && ERROR_MESSAGES[err.code]) {
    return ERROR_MESSAGES[err.code];
  }

  if (err.status === 401) {
    return ERROR_MESSAGES.UNAUTHORIZED;
  }

  return DEFAULT_ERROR_MESSAGE;
}

/**
 * Extracts per-field Indonesian validation messages keyed by field name.
 */
export function getValidationFieldErrors(err) {
  const fieldMap = {};
  if (err?.code !== 'VALIDATION_ERROR' || !Array.isArray(err.details)) {
    return fieldMap;
  }
  for (const detail of err.details) {
    const field = (detail?.field || 'form').split('.')[0];
    if (!fieldMap[field]) {
      fieldMap[field] = formatValidationDetail(detail);
    }
  }
  return fieldMap;
}
