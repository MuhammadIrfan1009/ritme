/**
 * Validates display_name (1-80 characters after trim).
 */
export function validateDisplayName(rawName) {
  const value = typeof rawName === 'string' ? rawName.trim() : '';
  if (!value) {
    return { valid: false, error: 'Nama tampilan wajib diisi.', value: '' };
  }
  if (value.length > 80) {
    return { valid: false, error: 'Nama tampilan maksimal 80 karakter.', value };
  }
  return { valid: true, error: '', value };
}
