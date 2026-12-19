import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dayDiff,
  formatTanggalPanjang,
  greetingForHour,
  hourInTimezone,
  todayInTimezone,
} from '../../frontend/js/utils/date.js';

test('addDays: aman lintas bulan, tahun, dan tahun kabisat 29 Februari', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addDays('2025-02-28', 1), '2025-03-01');
});

test('dayDiff: menghitung selisih hari UTC secara akurat', () => {
  assert.equal(dayDiff('2026-12-20', '2026-12-19'), 1);
  assert.equal(dayDiff('2026-12-18', '2026-12-19'), -1);
  assert.equal(dayDiff('2026-12-19', '2026-12-19'), 0);
  assert.equal(dayDiff('2024-03-01', '2024-02-28'), 2);
});

test('greetingForHour: semua batas jam 0-23', () => {
  assert.equal(greetingForHour(0), 'Selamat malam');
  assert.equal(greetingForHour(3), 'Selamat malam');
  assert.equal(greetingForHour(4), 'Selamat pagi');
  assert.equal(greetingForHour(10), 'Selamat pagi');
  assert.equal(greetingForHour(11), 'Selamat siang');
  assert.equal(greetingForHour(14), 'Selamat siang');
  assert.equal(greetingForHour(15), 'Selamat sore');
  assert.equal(greetingForHour(17), 'Selamat sore');
  assert.equal(greetingForHour(18), 'Selamat malam');
  assert.equal(greetingForHour(23), 'Selamat malam');
});

test('formatTanggalPanjang: format id-ID lengkap tanpa geser hari', () => {
  assert.equal(formatTanggalPanjang('2026-12-19'), 'Sabtu, 19 Desember 2026');
});

test('todayInTimezone & hourInTimezone: batas 23:59:59 dan 00:00:00 di Jakarta, Makassar, dan Kiritimati', () => {
  // Asia/Jakarta (UTC+7): 2026-12-19T16:59:59Z = 2026-12-19 23:59:59 WIB
  const jktBefore = new Date('2026-12-19T16:59:59Z');
  const jktAfter = new Date('2026-12-19T17:00:00Z');
  assert.equal(todayInTimezone('Asia/Jakarta', jktBefore), '2026-12-19');
  assert.equal(hourInTimezone('Asia/Jakarta', jktBefore), 23);
  assert.equal(todayInTimezone('Asia/Jakarta', jktAfter), '2026-12-20');
  assert.equal(hourInTimezone('Asia/Jakarta', jktAfter), 0);

  // Asia/Makassar (UTC+8): 2026-12-19T15:59:59Z = 2026-12-19 23:59:59 WITA
  const mksBefore = new Date('2026-12-19T15:59:59Z');
  const mksAfter = new Date('2026-12-19T16:00:00Z');
  assert.equal(todayInTimezone('Asia/Makassar', mksBefore), '2026-12-19');
  assert.equal(hourInTimezone('Asia/Makassar', mksBefore), 23);
  assert.equal(todayInTimezone('Asia/Makassar', mksAfter), '2026-12-20');
  assert.equal(hourInTimezone('Asia/Makassar', mksAfter), 0);

  // Pacific/Kiritimati (UTC+14): 2026-12-19T09:59:59Z = 2026-12-19 23:59:59, 10:00:00Z = 2026-12-20 00:00:00
  const kirBefore = new Date('2026-12-19T09:59:59Z');
  const kirAfter = new Date('2026-12-19T10:00:00Z');
  assert.equal(todayInTimezone('Pacific/Kiritimati', kirBefore), '2026-12-19');
  assert.equal(hourInTimezone('Pacific/Kiritimati', kirBefore), 23);
  assert.equal(todayInTimezone('Pacific/Kiritimati', kirAfter), '2026-12-20');
  assert.equal(hourInTimezone('Pacific/Kiritimati', kirAfter), 0);
});
