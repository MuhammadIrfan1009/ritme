import * as statsApi from '../api/stats.js';
import * as tasksApi from '../api/tasks.js';
import { createEmptyState, createErrorState, createSkeleton } from '../components/states.js';
import { createTaskGroup } from '../components/taskGroup.js';
import { openTaskForm } from '../components/taskForm.js';
import { showToast } from '../components/toast.js';
import {
  formatTanggalPanjang,
  greetingForHour,
  hourInTimezone,
  todayInTimezone,
} from '../utils/date.js';
import { getErrorMessage } from '../utils/errors.js';
import { emit, subscribe } from '../utils/events.js';
import { performStatusChange, performTaskDelete } from '../utils/taskActions.js';
import { buildTaskListQuery } from '../utils/taskPresenter.js';
import { validateTaskInput } from '../utils/taskValidation.js';

const ATTENTION_LIMIT = 8;

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

function resolveDisplayName(profile, session) {
  const name = profile?.display_name?.trim();
  if (name) return name;
  const email = session?.user?.email || '';
  if (email.includes('@')) {
    return email.split('@')[0];
  }
  return 'Teman';
}

export async function render(container, ctx) {
  destroy();

  const tz = ctx?.profile?.timezone || 'Asia/Jakarta';
  let today = todayInTimezone(tz);

  const state = {
    stats: null,
    statsLoading: true,
    statsError: null,
    attention: [],
    attentionLoading: true,
    attentionError: null,
    quickSubmitting: false,
  };

  let statsController = null;
  let attentionController = null;
  let reloadTimer = null;
  let statsSeq = 0;
  let attentionSeq = 0;

  function abortAll() {
    if (statsController) {
      statsController.abort();
      statsController = null;
    }
    if (attentionController) {
      attentionController.abort();
      attentionController = null;
    }
  }

  function onCtxAbort() {
    abortAll();
  }
  ctx.signal?.addEventListener('abort', onCtxAbort);

  function scheduleReload() {
    if (reloadTimer) clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (ctx.isCurrent()) {
        loadAll();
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
    updateHeroHeader();
    scheduleReload();
  });

  pageCleanup = () => {
    abortAll();
    if (reloadTimer) {
      clearTimeout(reloadTimer);
      reloadTimer = null;
    }
    ctx.signal?.removeEventListener('abort', onCtxAbort);
    unsubTasks();
    unsubDay();
  };

  // --- Hero Header ---
  const heroSection = document.createElement('section');
  heroSection.className = 'dash-section';

  const greetingEl = document.createElement('h2');
  greetingEl.className = 'dash-greeting';

  const dateEl = document.createElement('p');
  dateEl.className = 'dash-date';

  heroSection.append(greetingEl, dateEl);

  function updateHeroHeader() {
    const greeting = greetingForHour(hourInTimezone(tz));
    const name = resolveDisplayName(ctx.profile, ctx.session);
    greetingEl.textContent = `${greeting}, ${name}`;
    dateEl.textContent = formatTanggalPanjang(today);
  }
  updateHeroHeader();

  // --- Quick Add Inline ---
  const quickForm = document.createElement('form');
  quickForm.className = 'quick-add-card';
  quickForm.noValidate = true;

  const quickTitleRow = document.createElement('div');
  quickTitleRow.className = 'task-composer';

  const quickTitleInput = document.createElement('input');
  quickTitleInput.type = 'text';
  quickTitleInput.className = 'task-composer-input';
  quickTitleInput.placeholder = 'Tambah tugas cepat...';
  quickTitleInput.maxLength = 150;
  quickTitleInput.setAttribute('aria-label', 'Judul tugas cepat');

  const quickDetailBtn = document.createElement('button');
  quickDetailBtn.type = 'button';
  quickDetailBtn.className = 'btn btn-secondary task-composer-detail';
  quickDetailBtn.textContent = 'Detail';

  quickTitleRow.append(quickTitleInput, quickDetailBtn);

  const quickOptionsRow = document.createElement('div');
  quickOptionsRow.className = 'quick-add-options';

  const quickPrioSelect = document.createElement('select');
  quickPrioSelect.className = 'input quick-add-select';
  quickPrioSelect.setAttribute('aria-label', 'Prioritas tugas cepat');
  for (const [val, label] of [
    ['low', 'Prioritas rendah'],
    ['medium', 'Prioritas sedang'],
    ['high', 'Prioritas tinggi'],
  ]) {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = label;
    quickPrioSelect.appendChild(o);
  }
  quickPrioSelect.value = 'medium';

  const quickDateInput = document.createElement('input');
  quickDateInput.type = 'date';
  quickDateInput.className = 'input quick-add-date';
  quickDateInput.setAttribute('aria-label', 'Tenggat tugas cepat (opsional)');

  const quickSubmitBtn = document.createElement('button');
  quickSubmitBtn.type = 'submit';
  quickSubmitBtn.className = 'btn btn-primary quick-add-submit';
  quickSubmitBtn.textContent = 'Tambah';

  quickOptionsRow.append(quickPrioSelect, quickDateInput, quickSubmitBtn);
  quickForm.append(quickTitleRow, quickOptionsRow);

  const statsRegion = document.createElement('section');
  statsRegion.className = 'dash-section';
  statsRegion.setAttribute('aria-label', 'Ringkasan tugas');

  const attentionRegion = document.createElement('section');
  attentionRegion.className = 'dash-section';
  attentionRegion.setAttribute('aria-label', 'Perlu perhatian');

  container.append(heroSection, quickForm, statsRegion, attentionRegion);

  function renderStats() {
    statsRegion.replaceChildren();

    if (state.statsLoading) {
      statsRegion.appendChild(createSkeleton(2));
      return;
    }

    if (state.statsError) {
      statsRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat ringkasan',
          message: getErrorMessage(state.statsError),
          onRetry: () => loadStats(),
        })
      );
      return;
    }

    const stats = state.stats;
    if (!stats || stats.total === 0) {
      statsRegion.appendChild(
        createEmptyState({
          title: 'Mulai ritme Anda',
          description: 'Belum ada tugas. Tambahkan tugas pertama Anda melalui form di atas.',
          actionLabel: 'Tambah tugas pertama',
          onAction: () => openTaskForm({ triggerEl: quickTitleInput }),
          iconName: 'dashboard',
        })
      );
      return;
    }

    const pendingCount =
      (stats.by_status?.pending ?? 0) + (stats.by_status?.in_progress ?? 0);
    const completedCount = stats.by_status?.completed ?? 0;
    const overdueCount = stats.overdue ?? 0;
    const dueTodayCount = stats.due_today ?? 0;
    const pct = Math.max(0, Math.min(100, Number(stats.progress_percent) || 0));

    const grid = document.createElement('div');
    grid.className = 'stats-grid';

    const cards = [
      { label: 'Total', value: stats.total, danger: false },
      { label: 'Selesai', value: completedCount, danger: false },
      { label: 'Belum selesai', value: pendingCount, danger: false },
      { label: 'Terlambat', value: overdueCount, danger: overdueCount > 0 },
      { label: 'Tenggat hari ini', value: dueTodayCount, danger: false },
    ];

    for (const item of cards) {
      const card = document.createElement('div');
      card.className = item.danger ? 'stat-card stat-card-danger' : 'stat-card';

      const valEl = document.createElement('span');
      valEl.className = 'stat-value';
      valEl.textContent = String(item.value);

      const labelEl = document.createElement('span');
      labelEl.className = 'stat-label';
      labelEl.textContent = item.label;

      card.append(valEl, labelEl);
      grid.appendChild(card);
    }

    const progressCard = document.createElement('div');
    progressCard.className = 'progress-card';

    const progHeader = document.createElement('div');
    progHeader.className = 'progress-header';

    const progTitle = document.createElement('span');
    progTitle.textContent = 'Progres keseluruhan';

    const progText = document.createElement('strong');
    progText.textContent = `${pct}% selesai`;

    progHeader.append(progTitle, progText);

    const track = document.createElement('div');
    track.className = 'progress-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', 'Progres tugas keseluruhan');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(pct));

    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = `${pct}%`;

    track.appendChild(fill);
    progressCard.append(progHeader, track);
    statsRegion.append(grid, progressCard);
  }

  function renderAttention() {
    attentionRegion.replaceChildren();

    if (state.attentionLoading) {
      attentionRegion.appendChild(createSkeleton(3));
      return;
    }

    if (state.attentionError) {
      attentionRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat daftar tugas',
          message: getErrorMessage(state.attentionError),
          onRetry: () => loadAttention(),
        })
      );
      return;
    }

    if (state.stats && state.stats.total === 0 && state.attention.length === 0) {
      return;
    }

    if (state.attention.length === 0) {
      attentionRegion.appendChild(
        createEmptyState({
          title: 'Tidak ada tugas mendesak',
          description: 'Semua tugas yang jatuh tempo hingga hari ini sudah selesai.',
          actionLabel: 'Lihat Hari Ini',
          onAction: () => {
            window.location.hash = '#/today';
          },
          iconName: 'today',
        })
      );
      return;
    }

    const groupEl = createTaskGroup({
      title: `Perlu perhatian (${state.attention.length})`,
      actionLink: { href: '#/today', label: 'Lihat Hari Ini' },
      tasks: state.attention,
      rowOptions: {
        today,
        onToggleDone: (t, nextStatus) =>
          performStatusChange({
            task: t,
            nextStatus,
            ctx,
            source: 'dashboard-page',
            showUndo: nextStatus === 'completed',
          }),
        onStatusSelect: (t, nextStatus) =>
          performStatusChange({
            task: t,
            nextStatus,
            ctx,
            source: 'dashboard-page',
            showUndo: nextStatus === 'completed',
          }),
        onEdit: (t, triggerEl) => openTaskForm({ task: t, triggerEl }),
        onDelete: (t, triggerEl) =>
          performTaskDelete({
            task: t,
            triggerEl,
            ctx,
            source: 'dashboard-page',
          }),
      },
    });

    attentionRegion.appendChild(groupEl);
  }

  async function loadStats() {
    if (statsController) statsController.abort();
    const controller = new AbortController();
    statsController = controller;
    statsSeq += 1;
    const seq = statsSeq;

    state.statsLoading = true;
    state.statsError = null;
    renderStats();

    try {
      const data = await statsApi.get(today, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== statsSeq || controller.signal.aborted) return;
      state.stats = data;
      state.statsError = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== statsSeq) return;
      state.statsError = err;
    } finally {
      if (ctx.isCurrent() && seq === statsSeq) {
        state.statsLoading = false;
        renderStats();
      }
    }
  }

  async function loadAttention() {
    if (attentionController) attentionController.abort();
    const controller = new AbortController();
    attentionController = controller;
    attentionSeq += 1;
    const seq = attentionSeq;

    state.attentionLoading = true;
    state.attentionError = null;
    renderAttention();

    const query = buildTaskListQuery(
      {
        status: ['pending', 'in_progress'],
        due_to: today,
        sort: 'due_date',
        order: 'asc',
      },
      1,
      ATTENTION_LIMIT
    );

    try {
      const result = await tasksApi.list(query, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== attentionSeq || controller.signal.aborted) return;
      state.attention = Array.isArray(result.data) ? result.data : [];
      state.attentionError = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== attentionSeq) return;
      state.attentionError = err;
    } finally {
      if (ctx.isCurrent() && seq === attentionSeq) {
        state.attentionLoading = false;
        renderAttention();
      }
    }
  }

  function loadAll() {
    return Promise.allSettled([loadStats(), loadAttention()]);
  }

  quickForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.quickSubmitting) return;

    const validation = validateTaskInput({
      title: quickTitleInput.value,
      description: null,
      category: 'lainnya',
      priority: quickPrioSelect.value,
      status: 'pending',
      due_date: quickDateInput.value || null,
    });

    if (!validation.valid) {
      showToast(validation.errors.title || validation.errors.due_date || 'Input tidak valid.', 'warning');
      quickTitleInput.focus();
      return;
    }

    state.quickSubmitting = true;
    quickSubmitBtn.disabled = true;

    try {
      await tasksApi.create(validation.data);
      if (!ctx.isCurrent()) return;
      quickTitleInput.value = '';
      quickDateInput.value = '';
      quickPrioSelect.value = 'medium';
      showToast('Tugas ditambahkan.', 'success');
      emit('tasks:changed', { source: 'dashboard-quick-add', action: 'create' });
    } catch (err) {
      if (!ctx.isCurrent()) return;
      showToast(getErrorMessage(err), 'error');
    } finally {
      state.quickSubmitting = false;
      quickSubmitBtn.disabled = false;
    }
  });

  quickDetailBtn.addEventListener('click', () => {
    openTaskForm({
      initialTitle: quickTitleInput.value,
      triggerEl: quickDetailBtn,
      onSaved: () => {
        quickTitleInput.value = '';
      },
    });
  });

  await loadAll();
}
