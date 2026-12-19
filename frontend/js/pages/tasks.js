import * as tasksApi from '../api/tasks.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { performStatusChange, performTaskDelete } from '../utils/taskActions.js';
import { createEmptyState, createErrorState, createSkeleton } from '../components/states.js';
import { createTaskRow } from '../components/taskRow.js';
import { openTaskForm } from '../components/taskForm.js';
import { showToast } from '../components/toast.js';
import { todayInTimezone, addDays } from '../utils/date.js';
import { getErrorMessage } from '../utils/errors.js';
import { emit, subscribe } from '../utils/events.js';
import {
  buildTaskListQuery,
  getCategoryLabel,
  getStatusLabel,
  PRIORITY_SHORT_LABELS,
  SORT_LABELS,
} from '../utils/taskPresenter.js';
import { validateTaskInput } from '../utils/taskValidation.js';

const PAGE_LIMIT = 20;

const DEFAULT_FILTERS = Object.freeze({
  q: '',
  status: '',
  category: '',
  priority: '',
  due_to: '',
  sort: 'created_at',
  order: 'desc',
});

function readHashFilters(today) {
  const hash = window.location.hash || '';
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return { ...DEFAULT_FILTERS };
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const next = { ...DEFAULT_FILTERS };
  const status = params.get('status');
  const category = params.get('category');
  const priority = params.get('priority');
  const overdue = params.get('overdue');
  if (status) next.status = status;
  if (category) next.category = category;
  if (priority) next.priority = priority;
  if (overdue === '1') {
    next.status = 'pending,in_progress';
    next.due_to = addDays(today, -1);
    next.sort = 'due_date';
    next.order = 'asc';
  }
  return next;
}

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

export async function render(container, ctx) {
  destroy();

  const today = todayInTimezone(ctx?.profile?.timezone || 'Asia/Jakarta');

  const state = {
    filters: readHashFilters(today),
    tasks: [],
    meta: { page: 1, limit: PAGE_LIMIT, total: 0, total_pages: 0 },
    loading: true,
    loadingMore: false,
    error: null,
    composerSubmitting: false,
  };

  let activeRequestController = null;
  let searchDebounceTimer = null;
  let tasksChangedTimer = null;
  let requestSeq = 0;

  function cancelActiveRequest() {
    if (activeRequestController) {
      activeRequestController.abort();
      activeRequestController = null;
    }
  }

  function onCtxAbort() {
    cancelActiveRequest();
  }
  ctx.signal?.addEventListener('abort', onCtxAbort);

  const unsubscribeTasksChanged = subscribe('tasks:changed', (detail) => {
    if (!ctx.isCurrent()) return;
    if (detail?.source === 'tasks-page-inline') return;
    if (tasksChangedTimer) clearTimeout(tasksChangedTimer);
    tasksChangedTimer = setTimeout(() => {
      if (ctx.isCurrent()) {
        loadTasks({ page: 1, append: false });
      }
    }, 150);
  });

  pageCleanup = () => {
    cancelActiveRequest();
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    if (tasksChangedTimer) {
      clearTimeout(tasksChangedTimer);
      tasksChangedTimer = null;
    }
    ctx.signal?.removeEventListener('abort', onCtxAbort);
    unsubscribeTasksChanged();
  };

  // --- Static Toolbar DOM ---
  const toolbar = document.createElement('section');
  toolbar.className = 'tasks-toolbar';
  toolbar.setAttribute('aria-label', 'Tambah dan saring tugas');

  // Inline Quick Composer
  const composerForm = document.createElement('form');
  composerForm.className = 'task-composer';
  composerForm.noValidate = true;

  const composerInput = document.createElement('input');
  composerInput.type = 'text';
  composerInput.className = 'task-composer-input';
  composerInput.placeholder = 'Tambah tugas...';
  composerInput.maxLength = 150;
  composerInput.setAttribute('aria-label', 'Judul tugas baru');

  const composerDetailBtn = document.createElement('button');
  composerDetailBtn.type = 'button';
  composerDetailBtn.className = 'btn btn-secondary task-composer-detail';
  composerDetailBtn.textContent = 'Detail';

  composerForm.append(composerInput, composerDetailBtn);

  // Search & Filter Row
  const controlsRow = document.createElement('div');
  controlsRow.className = 'tasks-controls-row';

  const searchBox = document.createElement('div');
  searchBox.className = 'search-box';

  const searchIconWrap = document.createElement('span');
  searchIconWrap.className = 'search-icon';
  searchIconWrap.appendChild(icon('search', { size: 18 }));

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'input search-input';
  searchInput.placeholder = 'Cari judul atau deskripsi...';
  searchInput.maxLength = 100;
  searchInput.setAttribute('aria-label', 'Cari tugas');

  searchBox.append(searchIconWrap, searchInput);

  const filterBtn = document.createElement('button');
  filterBtn.type = 'button';
  filterBtn.className = 'btn btn-secondary filter-trigger-btn';

  const filterBtnLabel = document.createElement('span');
  filterBtnLabel.textContent = 'Filter';

  const filterBadge = document.createElement('span');
  filterBadge.className = 'filter-count-badge';
  filterBadge.hidden = true;

  filterBtn.append(filterBtnLabel, filterBadge);
  controlsRow.append(searchBox, filterBtn);

  const activeFiltersWrap = document.createElement('div');
  activeFiltersWrap.className = 'active-filters';
  activeFiltersWrap.hidden = true;

  toolbar.append(composerForm, controlsRow, activeFiltersWrap);

  const listRegion = document.createElement('div');
  const paginationRegion = document.createElement('div');

  container.append(toolbar, listRegion, paginationRegion);

  function countActiveFilters() {
    let count = 0;
    if (state.filters.status) count += 1;
    if (state.filters.category) count += 1;
    if (state.filters.priority) count += 1;
    if (state.filters.due_to) count += 1;
    if (state.filters.sort !== DEFAULT_FILTERS.sort || state.filters.order !== DEFAULT_FILTERS.order) {
      count += 1;
    }
    return count;
  }

  function hasAnyFilterOrSearch() {
    return Boolean(
      state.filters.q.trim() ||
        state.filters.status ||
        state.filters.category ||
        state.filters.priority ||
        state.filters.due_to
    );
  }

  function renderFilterChips() {
    const count = countActiveFilters();
    if (count > 0) {
      filterBadge.textContent = String(count);
      filterBadge.hidden = false;
    } else {
      filterBadge.textContent = '';
      filterBadge.hidden = true;
    }

    const chips = [];
    if (state.filters.status) {
      const statusLabel = state.filters.status.includes(',')
        ? 'Belum selesai'
        : getStatusLabel(state.filters.status);
      chips.push({
        label: `Status: ${statusLabel}`,
        onRemove: () => {
          state.filters.status = '';
          loadTasks({ page: 1, append: false });
        },
      });
    }
    if (state.filters.due_to) {
      chips.push({
        label: 'Terlambat',
        onRemove: () => {
          state.filters.due_to = '';
          loadTasks({ page: 1, append: false });
        },
      });
    }
    if (state.filters.category) {
      chips.push({
        label: `Kategori: ${getCategoryLabel(state.filters.category)}`,
        onRemove: () => {
          state.filters.category = '';
          loadTasks({ page: 1, append: false });
        },
      });
    }
    if (state.filters.priority) {
      chips.push({
        label: `Prioritas: ${PRIORITY_SHORT_LABELS[state.filters.priority] || state.filters.priority}`,
        onRemove: () => {
          state.filters.priority = '';
          loadTasks({ page: 1, append: false });
        },
      });
    }
    if (state.filters.sort !== DEFAULT_FILTERS.sort || state.filters.order !== DEFAULT_FILTERS.order) {
      const sortName = SORT_LABELS[state.filters.sort] || state.filters.sort;
      const orderName = state.filters.order === 'asc' ? 'Naik' : 'Turun';
      chips.push({
        label: `Urut: ${sortName} (${orderName})`,
        onRemove: () => {
          state.filters.sort = DEFAULT_FILTERS.sort;
          state.filters.order = DEFAULT_FILTERS.order;
          loadTasks({ page: 1, append: false });
        },
      });
    }

    activeFiltersWrap.replaceChildren();
    if (chips.length === 0) {
      activeFiltersWrap.hidden = true;
      return;
    }

    activeFiltersWrap.hidden = false;
    for (const chip of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip';
      btn.textContent = `${chip.label} ×`;
      btn.setAttribute('aria-label', `Hapus filter ${chip.label}`);
      btn.addEventListener('click', chip.onRemove);
      activeFiltersWrap.appendChild(btn);
    }
  }

  function resetAllFilters() {
    state.filters = { ...DEFAULT_FILTERS };
    searchInput.value = '';
    loadTasks({ page: 1, append: false });
  }

  async function handleStatusChange(task, nextStatus, { showUndo = false } = {}) {
    const previousIndex = state.tasks.findIndex((t) => t.id === task.id);
    if (previousIndex === -1) return;

    const matchesStatusFilter =
      !state.filters.status || state.filters.status === nextStatus;

    await performStatusChange({
      task,
      nextStatus,
      ctx,
      source: 'tasks-page-inline',
      showUndo,
      applyOptimistic: (t, status) => {
        if (matchesStatusFilter) {
          state.tasks[previousIndex] = { ...t, status };
        } else {
          state.tasks.splice(previousIndex, 1);
          state.meta.total = Math.max(0, (state.meta.total || 0) - 1);
        }
        renderListAndPagination();
      },
      rollbackOptimistic: (t) => {
        const currentIdx = state.tasks.findIndex((item) => item.id === t.id);
        if (currentIdx !== -1) {
          state.tasks[currentIdx] = t;
        } else {
          state.tasks.splice(Math.min(previousIndex, state.tasks.length), 0, t);
          state.meta.total = (state.meta.total || 0) + 1;
        }
        renderListAndPagination();
      },
      onAfterSuccess: (serverTask) => {
        const idx = state.tasks.findIndex((item) => item.id === task.id);
        if (idx !== -1) {
          state.tasks[idx] = { ...state.tasks[idx], ...serverTask };
          renderListAndPagination();
        } else if (!matchesStatusFilter && state.tasks.length === 0 && state.meta.total > 0) {
          loadTasks({ page: 1, append: false });
        }
      },
    });
  }

  async function handleDeleteTask(task, triggerEl) {
    await performTaskDelete({
      task,
      triggerEl,
      ctx,
      source: 'tasks-page-inline',
      onDeleted: (t) => {
        state.tasks = state.tasks.filter((item) => item.id !== t.id);
        state.meta.total = Math.max(0, (state.meta.total || 0) - 1);
        if (state.tasks.length === 0 && state.meta.total > 0) {
          loadTasks({ page: 1, append: false });
        } else {
          renderListAndPagination();
        }
      },
    });
  }

  function renderListAndPagination() {
    renderFilterChips();
    listRegion.replaceChildren();
    paginationRegion.replaceChildren();

    if (state.loading) {
      listRegion.appendChild(createSkeleton(4));
      return;
    }

    if (state.error) {
      listRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat tugas',
          message: getErrorMessage(state.error),
          onRetry: () => loadTasks({ page: 1, append: false }),
        })
      );
      return;
    }

    if (state.tasks.length === 0) {
      if (hasAnyFilterOrSearch()) {
        listRegion.appendChild(
          createEmptyState({
            title: 'Tidak ada hasil',
            description: 'Tidak ditemukan tugas yang sesuai dengan pencarian atau filter Anda.',
            actionLabel: 'Reset filter',
            onAction: resetAllFilters,
            iconName: 'search',
          })
        );
      } else {
        listRegion.appendChild(
          createEmptyState({
            title: 'Belum ada tugas',
            description: 'Tambahkan tugas pertama Anda untuk mulai mengatur ritme kerja.',
            actionLabel: 'Tambah tugas pertama',
            onAction: () => openTaskForm({ triggerEl: composerInput }),
            iconName: 'list',
          })
        );
      }
      return;
    }

    const listEl = document.createElement('div');
    listEl.className = 'task-list';

    for (const task of state.tasks) {
      const row = createTaskRow(task, {
        today,
        onToggleDone: (t, nextStatus) =>
          handleStatusChange(t, nextStatus, { showUndo: nextStatus === 'completed' }),
        onStatusSelect: (t, nextStatus) =>
          handleStatusChange(t, nextStatus, { showUndo: nextStatus === 'completed' }),
        onEdit: (t, triggerEl) => openTaskForm({ task: t, triggerEl }),
        onDelete: (t, triggerEl) => handleDeleteTask(t, triggerEl),
      });
      listEl.appendChild(row);
    }

    listRegion.appendChild(listEl);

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
          loadTasks({ page: state.meta.page + 1, append: true });
        }
      });
      pagWrap.appendChild(loadMoreBtn);
    }

    paginationRegion.appendChild(pagWrap);
  }

  async function loadTasks({ page = 1, append = false } = {}) {
    cancelActiveRequest();
    const controller = new AbortController();
    activeRequestController = controller;
    requestSeq += 1;
    const seq = requestSeq;

    if (append) {
      state.loadingMore = true;
    } else {
      state.loading = true;
      state.error = null;
    }
    renderListAndPagination();

    const query = buildTaskListQuery(state.filters, page, PAGE_LIMIT);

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
        renderListAndPagination();
      }
    }
  }

  function openFilterModal() {
    const form = document.createElement('form');
    form.className = 'form';

    function makeSelect(id, labelText, options, value) {
      const field = document.createElement('div');
      field.className = 'field';
      const label = document.createElement('label');
      label.htmlFor = id;
      label.textContent = labelText;
      const select = document.createElement('select');
      select.id = id;
      select.className = 'input';
      for (const opt of options) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        select.appendChild(o);
      }
      select.value = value;
      field.append(label, select);
      return { field, select };
    }

    const statusSel = makeSelect(
      'filter-status',
      'Status',
      [
        { value: '', label: 'Semua status' },
        { value: 'pending', label: 'Belum dikerjakan' },
        { value: 'in_progress', label: 'Sedang dikerjakan' },
        { value: 'completed', label: 'Selesai' },
      ],
      state.filters.status
    );

    const catSel = makeSelect(
      'filter-category',
      'Kategori',
      [
        { value: '', label: 'Semua kategori' },
        { value: 'akademik', label: 'Akademik' },
        { value: 'pekerjaan', label: 'Pekerjaan' },
        { value: 'personal', label: 'Personal' },
        { value: 'lainnya', label: 'Lainnya' },
      ],
      state.filters.category
    );

    const prioSel = makeSelect(
      'filter-priority',
      'Prioritas',
      [
        { value: '', label: 'Semua prioritas' },
        { value: 'high', label: 'Tinggi' },
        { value: 'medium', label: 'Sedang' },
        { value: 'low', label: 'Rendah' },
      ],
      state.filters.priority
    );

    const sortSel = makeSelect(
      'filter-sort',
      'Urutkan berdasarkan',
      [
        { value: 'created_at', label: 'Terbaru dibuat' },
        { value: 'due_date', label: 'Tenggat' },
        { value: 'priority', label: 'Prioritas' },
      ],
      state.filters.sort
    );

    const orderSel = makeSelect(
      'filter-order',
      'Arah urutan',
      [
        { value: 'desc', label: 'Menurun (Terbesar/Terbaru)' },
        { value: 'asc', label: 'Menaik (Terkecil/Terawal)' },
      ],
      state.filters.order
    );

    form.append(statusSel.field, catSel.field, prioSel.field, sortSel.field, orderSel.field);

    const footer = document.createElement('div');
    footer.className = 'confirm-actions';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-secondary';
    resetBtn.textContent = 'Reset';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn btn-primary';
    applyBtn.textContent = 'Terapkan';

    footer.append(resetBtn, applyBtn);

    const modalHandle = openModal({
      title: 'Filter & Urutan',
      content: form,
      footer,
      triggerEl: filterBtn,
    });

    resetBtn.addEventListener('click', () => {
      modalHandle.close();
      resetAllFilters();
    });

    applyBtn.addEventListener('click', () => {
      state.filters.status = statusSel.select.value;
      state.filters.category = catSel.select.value;
      state.filters.priority = prioSel.select.value;
      state.filters.sort = sortSel.select.value;
      state.filters.order = orderSel.select.value;
      modalHandle.close();
      loadTasks({ page: 1, append: false });
    });
  }

  // --- Event Listeners ---
  composerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.composerSubmitting) return;

    const validation = validateTaskInput({
      title: composerInput.value,
      description: null,
      category: 'lainnya',
      priority: 'medium',
      status: 'pending',
      due_date: null,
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
      showToast('Tugas ditambahkan.', 'success');
      emit('tasks:changed', { source: 'tasks-page-composer', action: 'create' });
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

  searchInput.addEventListener('input', () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }
    searchDebounceTimer = setTimeout(() => {
      state.filters.q = searchInput.value;
      loadTasks({ page: 1, append: false });
    }, 300);
  });

  filterBtn.addEventListener('click', openFilterModal);

  loadTasks({ page: 1, append: false });
}
