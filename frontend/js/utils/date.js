const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtcMs(isoDate) {
  if (typeof isoDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Returns today's date string ('YYYY-MM-DD') in the given IANA timezone.
 */
export function todayInTimezone(tz = 'Asia/Jakarta', now = new Date()) {
  const safeTz = tz || 'Asia/Jakarta';
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }

  const parts = formatter.formatToParts(now);
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Returns the current hour (0-23) in the given IANA timezone.
 */
export function hourInTimezone(tz = 'Asia/Jakarta', now = new Date()) {
  const safeTz = tz || 'Asia/Jakarta';
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: safeTz,
      hour: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      hourCycle: 'h23',
    });
  }
  const hourStr = formatter.format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return Number.isFinite(parsed) ? parsed % 24 : 0;
}

/**
 * Greeting boundaries (24h local clock):
 * - 04..10 -> Selamat pagi
 * - 11..14 -> Selamat siang
 * - 15..17 -> Selamat sore
 * - 18..23 and 00..03 -> Selamat malam
 */
export function greetingForHour(hour) {
  const h = Number(hour);
  if (h >= 4 && h <= 10) return 'Selamat pagi';
  if (h >= 11 && h <= 14) return 'Selamat siang';
  if (h >= 15 && h <= 17) return 'Selamat sore';
  return 'Selamat malam';
}

/**
 * Adds n days (positive or negative) to a 'YYYY-MM-DD' date using UTC arithmetic.
 */
export function addDays(isoDate, n) {
  const ms = parseIsoDateUtcMs(isoDate);
  if (ms === null || !Number.isInteger(n)) return '';
  const target = new Date(ms + n * MS_PER_DAY);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns integer day difference (a - b) using UTC arithmetic.
 */
export function dayDiff(a, b) {
  const msA = parseIsoDateUtcMs(a);
  const msB = parseIsoDateUtcMs(b);
  if (msA === null || msB === null) return null;
  return Math.round((msA - msB) / MS_PER_DAY);
}

/**
 * Formats a 'YYYY-MM-DD' date string into Indonesian locale (e.g. '19 Des 2026').
 */
export function formatTanggal(isoDate, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const ms = parseIsoDateUtcMs(isoDate);
  if (ms === null) return '';
  return new Intl.DateTimeFormat('id-ID', {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(ms));
}

/**
 * Formats a 'YYYY-MM-DD' date string into long Indonesian format (e.g. 'Sabtu, 19 Desember 2026').
 */
export function formatTanggalPanjang(isoDate) {
  return formatTanggal(isoDate, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Returns true if dueDate ('YYYY-MM-DD') is strictly before today ('YYYY-MM-DD').
 */
export function isOverdue(dueDate, today) {
  const diff = dayDiff(dueDate, today);
  return diff !== null && diff < 0;
}
