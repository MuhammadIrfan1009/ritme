import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStatsBars,
  calcStatPercent,
} from '../../frontend/js/utils/statsPresenter.js';

test('calcStatPercent: pembagian nol mengembalikan 0 dan pembulatan benar', () => {
  assert.equal(calcStatPercent(0, 0), 0);
  assert.equal(calcStatPercent(3, 0), 0);
  assert.equal(calcStatPercent(1, 3), 33);
  assert.equal(calcStatPercent(2, 3), 67);
  assert.equal(calcStatPercent(5, 5), 100);
});

test('buildStatsBars: membangun bar status dan kategori dengan label & persentase', () => {
  const { statusBars, categoryBars } = buildStatsBars({
    total: 4,
    by_status: { pending: 1, in_progress: 1, completed: 2 },
    by_category: { akademik: 2, pekerjaan: 1, personal: 0, lainnya: 1 },
  });

  assert.equal(statusBars.length, 3);
  assert.deepEqual(
    statusBars.map((b) => [b.label, b.count, b.percent]),
    [
      ['Belum dikerjakan', 1, 25],
      ['Sedang dikerjakan', 1, 25],
      ['Selesai', 2, 50],
    ]
  );

  assert.equal(categoryBars.length, 4);
  assert.deepEqual(
    categoryBars.map((b) => [b.label, b.count, b.percent]),
    [
      ['Akademik', 2, 50],
      ['Pekerjaan', 1, 25],
      ['Personal', 0, 0],
      ['Lainnya', 1, 25],
    ]
  );
});
