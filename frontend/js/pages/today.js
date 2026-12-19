import * as tasksApi from '../api/tasks.js';
import { createEmptyState, createErrorState, createSkeleton } from '../components/states.js';
import { createTaskGroup } from '../components/taskGroup.js';
import { openTaskForm } from '../components/taskForm.js';
import { showToast } from '../components/toast.js';
import { addDays, todayInTimezone } from '../utils/date.js';
import { getErrorMessage } from '../utils/errors.js';
import { emit, subscribe } from '../utils/events.js';
import { performStatusChange, performTaskDelete } from '../utils/taskActions.js';
import { partitionToday } from '../utils/taskGroups.js';
import { buildTaskListQuery } from '../utils/taskPresenter.js';
import { validateTaskInput } from '../utils/taskValidation.js';

const SECTION_LIMIT = 50;

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

export async function render(container, ctx) {
  destroy();

  const tz = ctx?.profile?.timezone || 'Asia/Jakarta';
  let today = todayInTimezone(tz);

  const state = {
    overdue: [],
    overdueTotal: 0,
    todayTasks: [],
    todayTotal: 0,
    loading: true,
    error: null,
    composerSubmitting: false,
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
        loadToday();
      }
    }, 150);
  }

  const unsubTasks = subscribe('tasks:changed', (detail) => {
    if (!ctx.isCurrent()) return;
    if (detail?.source === 'today-page-inline') return;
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

  // Inline Quick Composer (due_date = today)
  const toolbar = document.createElement('section');
  toolbar.className = 'tasks-toolbar';

  const composerForm = document.createElement('form');
  composerForm.className = 'task-composer';
  composerForm.noValidate = true;

  const composerInput = document.createElement('input');
  composerInput.type = 'text';
  composerInput.className = 'task-composer-input';
  composerInput.placeholder = 'Tambah tugas untuk hari ini...';
  composerInput.maxLength = 150;
  composerInput.setAttribute('aria-label', 'Judul tugas untuk hari ini');

  const composerDetailBtn = document.createElement('button');
  composerDetailBtn.type = 'button';
  composerDetailBtn.className = 'btn btn-secondary task-composer-detail';
  composerDetailBtn.textContent = 'Detail';

  composerForm.append(composerInput, composerDetailBtn);
  toolbar.appendChild(composerForm);

  const contentRegion = document.createElement('div');
  container.append(toolbar, contentRegion);

  async function handleStatusChange(task, nextStatus, { showUndo = false } = {}) {
    const overdueIdx = state.overdue.findIndex((t) => t.id === task.id);
    const todayIdx = state.todayTasks.findIndex((t) => t.id === task.id);

    await performStatusChange({
      task,
      nextStatus,
      ctx,
      source: 'today-page-inline',
      showUndo,
      applyOptimistic: (t, status) => {
        if (overdueIdx !== -1 && status === 'completed') {
          state.overdue.splice(overdueIdx, 1);
        } else if (overdueIdx !== -1) {
          state.overdue[overdueIdx] = { ...t, status };
        }
        if (todayIdx !== -1) {
          state.todayTasks[todayIdx] = { ...t, status };
        }
        renderContent();
      },
      rollbackOptimistic: (t) => {
        if (overdueIdx !== -1) {
          if (state.overdue.some((item) => item.id === t.id)) {
            const idx = state.overdue.findIndex((item) => item.id === t.id);
            state.overdue[idx] = t;
          } else {
            state.overdue.splice(Math.min(overdueIdx, state.overdue.length), 0, t);
          }
        }
        if (todayIdx !== -1) {
          state.todayTasks[todayIdx] = t;
        }
        renderContent();
      },
      onAfterSuccess: (serverTask) => {
        const oIdx = state.overdue.findIndex((item) => item.id === task.id);
        if (oIdx !== -1) {
          state.overdue[oIdx] = { ...state.overdue[oIdx], ...serverTask };
        }
        const tIdx = state.todayTasks.findIndex((item) => item.id === task.id);
        if (tIdx !== -1) {
          state.todayTasks[tIdx] = { ...state.todayTasks[tIdx], ...serverTask };
        }
        renderContent();
      },
    });
  }

  async function handleDeleteTask(task, triggerEl) {
    await performTaskDelete({
      task,
      triggerEl,
      ctx,
      source: 'today-page-inline',
      onDeleted: (t) => {
        state.overdue = state.overdue.filter((item) => item.id !== t.id);
        state.todayTasks = state.todayTasks.filter((item) => item.id !== t.id);
        renderContent();
      },
    });
  }

  function renderContent() {
    contentRegion.replaceChildren();

    if (state.loading) {
      contentRegion.appendChild(createSkeleton(4));
      return;
    }

    if (state.error) {
      contentRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat tugas hari ini',
          message: getErrorMessage(state.error),
          onRetry: () => loadToday(),
        })
      );
      return;
    }

    if (state.overdue.length === 0 && state.todayTasks.length === 0) {
      contentRegion.appendChild(
        createEmptyState({
          title: 'Hari ini kosong',
          description: 'Tidak ada tugas yang jatuh tempo hari ini atau terlambat.',
          iconName: 'today',
        })
      );
      return;
    }

    const rowOptions = {
      today,
      onToggleDone: (t, nextStatus) =>
        handleStatusChange(t, nextStatus, { showUndo: nextStatus === 'completed' }),
      onStatusSelect: (t, nextStatus) =>
        handleStatusChange(t, nextStatus, { showUndo: nextStatus === 'completed' }),
      onEdit: (t, triggerEl) => openTaskForm({ task: t, triggerEl }),
      onDelete: (t, triggerEl) => handleDeleteTask(t, triggerEl),
    };

    if (state.overdue.length > 0) {
      contentRegion.appendChild(
        createTaskGroup({
          title: `Terlambat (${state.overdue.length})`,
          danger: true,
          actionLink:
            state.overdueTotal > SECTION_LIMIT
              ? { href: '#/tasks', label: 'Lihat semua di Semua Tugas' }
              : null,
          tasks: state.overdue,
          rowOptions,
        })
      );
    }

    if (state.todayTasks.length > 0) {
      const { belumSelesai, selesai } = partitionToday(state.todayTasks);
      const orderedToday = [...belumSelesai, ...selesai];
      contentRegion.appendChild(
        createTaskGroup({
          title: `Hari ini (${orderedToday.length})`,
          actionLink:
            state.todayTotal > SECTION_LIMIT
              ? { href: '#/tasks', label: 'Lihat semua di Semua Tugas' }
              : null,
          tasks: orderedToday,
          rowOptions,
        })
      );
    }
  }

  async function loadToday() {
    cancelActive();
    const controller = new AbortController();
    activeController = controller;
    requestSeq += 1;
    const seq = requestSeq;

    state.loading = true;
    state.error = null;
    renderContent();

    const yesterday = addDays(today, -1);

    const overdueQuery = buildTaskListQuery(
      {
        status: ['pending', 'in_progress'],
        due_to: yesterday,
        sort: 'due_date',
        order: 'asc',
      },
      1,
      SECTION_LIMIT
    );

    const todayQuery = buildTaskListQuery(
      {
        due_from: today,
        due_to: today,
        sort: 'priority',
        order: 'desc',
      },
      1,
      SECTION_LIMIT
    );

    try {
      const [overdueRes, todayRes] = await Promise.all([
        tasksApi.list(overdueQuery, { signal: controller.signal }),
        tasksApi.list(todayQuery, { signal: controller.signal }),
      ]);

      if (!ctx.isCurrent() || seq !== requestSeq || controller.signal.aborted) {
        return;
      }

      state.overdue = Array.isArray(overdueRes.data) ? overdueRes.data : [];
      state.overdueTotal = overdueRes.meta?.total ?? state.overdue.length;
      state.todayTasks = Array.isArray(todayRes.data) ? todayRes.data : [];
      state.todayTotal = todayRes.meta?.total ?? state.todayTasks.length;
      state.error = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== requestSeq) {
        return;
      }
      state.error = err;
    } finally {
      if (ctx.isCurrent() && seq === requestSeq) {
        state.loading = false;
        renderContent();
      }
    }
  }

  composerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.composerSubmitting) return;

    const validation = validateTaskInput({
      title: composerInput.value,
      description: null,
      category: 'lainnya',
      priority: 'medium',
      status: 'pending',
      due_date: today,
    });

    if (!validation.valid) {
      showToast(validation.errors.title || 'Judul tidak valid.', 'warning');
      composerInput.focus();
      return;
    }

    state.composerSubmitting = true;
    composerInput.disabled = true;

    try {
      await tasksApi.create(validation.data);
      if (!ctx.isCurrent()) return;
      composerInput.value = '';
      showToast('Tugas ditambahkan untuk hari ini.', 'success');
      emit('tasks:changed', { source: 'today-page-composer', action: 'create' });
    } catch (err) {
      if (!ctx.isCurrent()) return;
      showToast(getErrorMessage(err), 'error');
    } finally {
      state.composerSubmitting = false;
      composerInput.disabled = false;
      if (ctx.isCurrent()) {
        composerInput.focus();
      }
    }
  });

  composerDetailBtn.addEventListener('click', () => {
    openTaskForm({
      initialTitle: composerInput.value,
      triggerEl: composerDetailBtn,
      onSaved: () => {
        composerInput.value = '';
      },
    });
  });

  loadToday();
}
