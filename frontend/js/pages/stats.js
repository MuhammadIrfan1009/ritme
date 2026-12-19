import * as statsApi from '../api/stats.js';
import { createEmptyState, createErrorState, createSkeleton } from '../components/states.js';
import { openTaskForm } from '../components/taskForm.js';
import { todayInTimezone } from '../utils/date.js';
import { getErrorMessage } from '../utils/errors.js';
import { subscribe } from '../utils/events.js';
import { buildStatsBars } from '../utils/statsPresenter.js';

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

function createBarsCard(title, bars) {
  const card = document.createElement('section');
  card.className = 'stats-bars-card';
  card.setAttribute('aria-label', title);

  const heading = document.createElement('h2');
  heading.className = 'stats-bars-title';
  heading.textContent = title;
  card.appendChild(heading);

  const list = document.createElement('div');
  list.className = 'stats-bars-list';

  for (const bar of bars) {
    const row = document.createElement('div');
    row.className = 'stat-bar-row';

    const labelRow = document.createElement('div');
    labelRow.className = 'stat-bar-label-row';

    const label = document.createElement('span');
    label.className = 'stat-bar-label';
    label.textContent = bar.label;

    const countText = document.createElement('span');
    countText.className = 'stat-bar-value';
    countText.textContent = `${bar.count} (${bar.percent}%)`;

    labelRow.append(label, countText);

    const track = document.createElement('div');
    track.className = 'progress-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', `${bar.label}: ${bar.count} dari total (${bar.percent}%)`);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(bar.percent));

    const fill = document.createElement('div');
    fill.className = `progress-fill ${bar.toneClass}`;
    fill.style.width = `${bar.percent}%`;

    track.appendChild(fill);
    row.append(labelRow, track);
    list.appendChild(row);
  }

  card.appendChild(list);
  return card;
}

export async function render(container, ctx) {
  destroy();

  const tz = ctx?.profile?.timezone || 'Asia/Jakarta';
  let today = todayInTimezone(tz);

  const state = {
    stats: null,
    loading: true,
    error: null,
  };

  let activeController = null;
  let reloadTimer = null;
  let requestSeq = 0;

  function cancelActive() {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  }

  function onCtxAbort() {
    cancelActive();
  }
  ctx.signal?.addEventListener('abort', onCtxAbort);

  function scheduleReload() {
    if (reloadTimer) clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (ctx.isCurrent()) {
        loadStats();
      }
    }, 150);
  }

  const unsubTasks = subscribe('tasks:changed', () => {
    if (!ctx.isCurrent()) return;
    scheduleReload();
  });

  const unsubDay = subscribe('day:changed', (detail) => {
    if (!ctx.isCurrent()) return;
    today = detail?.today || todayInTimezone(tz);
    scheduleReload();
  });

  pageCleanup = () => {
    cancelActive();
    if (reloadTimer) {
      clearTimeout(reloadTimer);
      reloadTimer = null;
    }
    ctx.signal?.removeEventListener('abort', onCtxAbort);
    unsubTasks();
    unsubDay();
  };

  const region = document.createElement('div');
  container.appendChild(region);

  function renderView() {
    region.replaceChildren();

    if (state.loading) {
      region.appendChild(createSkeleton(3));
      return;
    }

    if (state.error) {
      region.appendChild(
        createErrorState({
          title: 'Gagal memuat statistik',
          message: getErrorMessage(state.error),
          onRetry: () => loadStats(),
        })
      );
      return;
    }

    const stats = state.stats;
    if (!stats || stats.total === 0) {
      region.appendChild(
        createEmptyState({
          title: 'Belum ada data statistik',
          description: 'Tambahkan tugas pertama Anda untuk melihat ringkasan progres.',
          actionLabel: 'Tambah tugas',
          onAction: () => openTaskForm(),
          iconName: 'stats',
        })
      );
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'stats-grid';

    const summaryCards = [
      { label: 'Total tugas', value: stats.total, danger: false },
      { label: 'Terlambat', value: stats.overdue ?? 0, danger: (stats.overdue ?? 0) > 0 },
      { label: 'Tenggat hari ini', value: stats.due_today ?? 0, danger: false },
      { label: 'Progres selesai', value: `${stats.progress_percent ?? 0}%`, danger: false },
    ];

    for (const item of summaryCards) {
      const card = document.createElement('div');
      card.className = item.danger ? 'stat-card stat-card-danger' : 'stat-card';

      const val = document.createElement('span');
      val.className = 'stat-value';
      val.textContent = String(item.value);

      const lbl = document.createElement('span');
      lbl.className = 'stat-label';
      lbl.textContent = item.label;

      card.append(val, lbl);
      grid.appendChild(card);
    }

    const { statusBars, categoryBars } = buildStatsBars(stats);

    region.append(
      grid,
      createBarsCard('Berdasarkan status', statusBars),
      createBarsCard('Berdasarkan kategori', categoryBars)
    );
  }

  async function loadStats() {
    cancelActive();
    const controller = new AbortController();
    activeController = controller;
    requestSeq += 1;
    const seq = requestSeq;

    state.loading = true;
    state.error = null;
    renderView();

    try {
      const data = await statsApi.get(today, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== requestSeq || controller.signal.aborted) return;
      state.stats = data;
      state.error = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== requestSeq) return;
      state.error = err;
    } finally {
      if (ctx.isCurrent() && seq === requestSeq) {
        state.loading = false;
        renderView();
      }
    }
  }

  loadStats();
}
