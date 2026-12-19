import * as tasksApi from '../api/tasks.js';
import { createEmptyState, createErrorState, createSkeleton } from '../components/states.js';
import { createTaskGroup } from '../components/taskGroup.js';
import { openTaskForm } from '../components/taskForm.js';
import { showToast } from '../components/toast.js';
import { addDays, todayInTimezone } from '../utils/date.js';
import { getErrorMessage } from '../utils/errors.js';
import { subscribe } from '../utils/events.js';
import { performStatusChange, performTaskDelete } from '../utils/taskActions.js';
import { groupUpcoming } from '../utils/taskGroups.js';
import { buildTaskListQuery } from '../utils/taskPresenter.js';

const PAGE_LIMIT = 20;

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
    tasks: [],
    meta: { page: 1, limit: PAGE_LIMIT, total: 0, total_pages: 0 },
    loading: true,
    loadingMore: false,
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
        loadUpcoming({ page: 1, append: false });
      }
    }, 150);
  }

  const unsubTasks = subscribe('tasks:changed', (detail) => {
    if (!ctx.isCurrent()) return;
    if (detail?.source === 'upcoming-page-inline') return;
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

  const listRegion = document.createElement('div');
  const paginationRegion = document.createElement('div');
  container.append(listRegion, paginationRegion);

  async function handleStatusChange(task, nextStatus, { showUndo = false } = {}) {
    const prevIdx = state.tasks.findIndex((t) => t.id === task.id);
    if (prevIdx === -1) return;

    await performStatusChange({
      task,
      nextStatus,
      ctx,
      source: 'upcoming-page-inline',
      showUndo,
      applyOptimistic: (t, status) => {
        if (status === 'completed') {
          state.tasks.splice(prevIdx, 1);
          state.meta.total = Math.max(0, (state.meta.total || 0) - 1);
        } else {
          state.tasks[prevIdx] = { ...t, status };
        }
        renderView();
      },
      rollbackOptimistic: (t) => {
        const idx = state.tasks.findIndex((item) => item.id === t.id);
        if (idx !== -1) {
          state.tasks[idx] = t;
        } else {
          state.tasks.splice(Math.min(prevIdx, state.tasks.length), 0, t);
          state.meta.total = (state.meta.total || 0) + 1;
        }
        renderView();
      },
      onAfterSuccess: (serverTask) => {
        const idx = state.tasks.findIndex((item) => item.id === task.id);
        if (idx !== -1) {
          state.tasks[idx] = { ...state.tasks[idx], ...serverTask };
          renderView();
        } else if (state.tasks.length === 0 && state.meta.total > 0) {
          loadUpcoming({ page: 1, append: false });
        }
      },
    });
  }

  async function handleDeleteTask(task, triggerEl) {
    await performTaskDelete({
      task,
      triggerEl,
      ctx,
      source: 'upcoming-page-inline',
      onDeleted: (t) => {
        state.tasks = state.tasks.filter((item) => item.id !== t.id);
        state.meta.total = Math.max(0, (state.meta.total || 0) - 1);
        if (state.tasks.length === 0 && state.meta.total > 0) {
          loadUpcoming({ page: 1, append: false });
        } else {
          renderView();
        }
      },
    });
  }

  function renderView() {
    listRegion.replaceChildren();
    paginationRegion.replaceChildren();

    if (state.loading) {
      listRegion.appendChild(createSkeleton(4));
      return;
    }

    if (state.error) {
      listRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat tugas mendatang',
          message: getErrorMessage(state.error),
          onRetry: () => loadUpcoming({ page: 1, append: false }),
        })
      );
      return;
    }

    const groups = groupUpcoming(state.tasks, today);
    if (groups.length === 0) {
      listRegion.appendChild(
        createEmptyState({
          title: 'Belum ada jadwal mendatang',
          description: 'Tugas tanpa tenggat tersedia di halaman Semua Tugas.',
          actionLabel: 'Tambah tugas',
          onAction: () => openTaskForm(),
          iconName: 'upcoming',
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

    for (const group of groups) {
      listRegion.appendChild(
        createTaskGroup({
          title: group.label,
          tasks: group.tasks,
          rowOptions,
        })
      );
    }

    const pagWrap = document.createElement('div');
    pagWrap.className = 'tasks-pagination';

    const info = document.createElement('p');
    info.className = 'tasks-count-info';
    info.textContent = `Menampilkan ${state.tasks.length} dari ${state.meta.total}`;
    pagWrap.appendChild(info);

    if (state.meta.page < state.meta.total_pages) {
      const loadMoreBtn = document.createElement('button');
      loadMoreBtn.type = 'button';
      loadMoreBtn.className = 'btn btn-secondary load-more-btn';
      loadMoreBtn.disabled = state.loadingMore;
      loadMoreBtn.textContent = state.loadingMore ? 'Memuat...' : 'Muat lebih banyak';
      loadMoreBtn.addEventListener('click', () => {
        if (!state.loadingMore) {
          loadUpcoming({ page: state.meta.page + 1, append: true });
        }
      });
      pagWrap.appendChild(loadMoreBtn);
    }

    const hint = document.createElement('p');
    hint.className = 'upcoming-hint';
    hint.textContent = 'Tugas tanpa tenggat dapat dilihat di halaman Semua.';
    pagWrap.appendChild(hint);

    paginationRegion.appendChild(pagWrap);
  }

  async function loadUpcoming({ page = 1, append = false } = {}) {
    cancelActive();
    const controller = new AbortController();
    activeController = controller;
    requestSeq += 1;
    const seq = requestSeq;

    if (append) {
      state.loadingMore = true;
    } else {
      state.loading = true;
      state.error = null;
    }
    renderView();

    const query = buildTaskListQuery(
      {
        due_from: addDays(today, 1),
        status: ['pending', 'in_progress'],
        sort: 'due_date',
        order: 'asc',
      },
      page,
      PAGE_LIMIT
    );

    try {
      const result = await tasksApi.list(query, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== requestSeq || controller.signal.aborted) {
        return;
      }

      const incoming = Array.isArray(result.data) ? result.data : [];
      state.tasks = append ? [...state.tasks, ...incoming] : incoming;
      state.meta = result.meta || {
        page,
        limit: PAGE_LIMIT,
        total: state.tasks.length,
        total_pages: 1,
      };
      state.error = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== requestSeq) {
        return;
      }
      if (append) {
        showToast(getErrorMessage(err), 'error');
      } else {
        state.error = err;
      }
    } finally {
      if (ctx.isCurrent() && seq === requestSeq) {
        state.loading = false;
        state.loadingMore = false;
        renderView();
      }
    }
  }

  loadUpcoming({ page: 1, append: false });
}
