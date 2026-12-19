import * as tasksApi from '../api/tasks.js';
import * as subtasksApi from '../api/subtasks.js';
import { createIcon } from './icons.js';
import { createErrorState, createSkeleton } from './states.js';
import { showToast } from './toast.js';
import { getErrorMessage } from '../utils/errors.js';
import { emit } from '../utils/events.js';
import {
  getPostMutationActions,
  getSubtaskProgress,
  MAX_SUBTASKS_PER_TASK,
  sortSubtasks,
  validateSubtaskTitle,
} from '../utils/subtaskHelpers.js';

/**
 * Renders the "Subtugas" section inside the edit task modal.
 * Returns { element, destroy }.
 */
export function createSubtaskSection({ taskId }) {
  const section = document.createElement('section');
  section.className = 'subtask-section';
  section.setAttribute('aria-label', 'Subtugas');

  const controller = new AbortController();
  let disposed = false;

  const state = {
    subtasks: [],
    loading: true,
    error: null,
    adding: false,
    pendingIds: new Set(),
  };

  function isAlive() {
    return !disposed && !controller.signal.aborted && section.isConnected;
  }

  // Header + progress label
  const header = document.createElement('div');
  header.className = 'subtask-header';

  const heading = document.createElement('h3');
  heading.className = 'subtask-heading';
  heading.textContent = 'Subtugas';

  const progressLabel = document.createElement('span');
  progressLabel.className = 'subtask-progress-label';
  progressLabel.textContent = '0/0';

  header.append(heading, progressLabel);

  // 4px progress bar
  const track = document.createElement('div');
  track.className = 'progress-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', 'Progres subtugas');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', '0');

  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  track.appendChild(fill);

  // Add subtask input row (Enter submits)
  const addRow = document.createElement('div');
  addRow.className = 'subtask-add-row';

  const addInput = document.createElement('input');
  addInput.type = 'text';
  addInput.className = 'input subtask-add-input';
  addInput.maxLength = 150;
  addInput.placeholder = 'Tambah subtugas lalu tekan Enter...';
  addInput.setAttribute('aria-label', 'Tambah subtugas baru');

  const addErrorEl = document.createElement('span');
  addErrorEl.className = 'field-error';
  addErrorEl.hidden = true;

  const limitNoteEl = document.createElement('p');
  limitNoteEl.className = 'subtask-limit-note';
  limitNoteEl.textContent = `Batas maksimal ${MAX_SUBTASKS_PER_TASK} subtugas per tugas tercapai.`;
  limitNoteEl.hidden = true;

  addRow.append(addInput, addErrorEl, limitNoteEl);

  const listRegion = document.createElement('div');
  section.append(header, track, listRegion, addRow);

  function updateProgressUI() {
    const progress = getSubtaskProgress(state.subtasks);
    progressLabel.textContent = progress.label;
    track.setAttribute('aria-valuenow', String(progress.percent));
    fill.style.width = `${progress.percent}%`;

    const atLimit = state.subtasks.length >= MAX_SUBTASKS_PER_TASK;
    addInput.disabled = state.adding || atLimit;
    limitNoteEl.hidden = !atLimit;
  }

  async function handleToggleDone(subtask) {
    if (state.pendingIds.has(subtask.id)) return;
    const idx = state.subtasks.findIndex((s) => s.id === subtask.id);
    if (idx === -1) return;

    const prev = state.subtasks[idx];
    const nextDone = !prev.is_done;
    state.pendingIds.add(subtask.id);
    state.subtasks[idx] = { ...prev, is_done: nextDone };
    renderList();

    try {
      const updated = await subtasksApi.update(subtask.id, { is_done: nextDone });
      const actions = getPostMutationActions({ succeeded: true, alive: isAlive() });
      if (actions.updateUi) {
        const curIdx = state.subtasks.findIndex((s) => s.id === subtask.id);
        if (curIdx !== -1) {
          state.subtasks[curIdx] = updated;
        }
      }
      if (actions.emitChanged) {
        emit('tasks:changed', { source: 'subtask-section', action: 'toggle', taskId });
      }
    } catch (err) {
      const actions = getPostMutationActions({ succeeded: false, alive: isAlive() });
      if (actions.rollbackUi) {
        const curIdx = state.subtasks.findIndex((s) => s.id === subtask.id);
        if (curIdx !== -1) {
          state.subtasks[curIdx] = prev;
        }
      }
      if (actions.notifyError) {
        showToast(getErrorMessage(err), 'error');
      }
    } finally {
      state.pendingIds.delete(subtask.id);
      if (isAlive()) {
        renderList();
      }
    }
  }

  async function handleRename(subtask, newTitleRaw, inputEl) {
    if (state.pendingIds.has(subtask.id)) return;
    const validation = validateSubtaskTitle(newTitleRaw);
    if (!validation.valid) {
      showToast(validation.error, 'warning');
      inputEl.value = subtask.title;
      return;
    }
    if (validation.value === subtask.title) {
      inputEl.value = subtask.title;
      return;
    }

    const idx = state.subtasks.findIndex((s) => s.id === subtask.id);
    if (idx === -1) return;
    const prev = state.subtasks[idx];
    state.pendingIds.add(subtask.id);
    state.subtasks[idx] = { ...prev, title: validation.value };
    renderList();

    try {
      const updated = await subtasksApi.update(subtask.id, { title: validation.value });
      const actions = getPostMutationActions({ succeeded: true, alive: isAlive() });
      if (actions.updateUi) {
        const curIdx = state.subtasks.findIndex((s) => s.id === subtask.id);
        if (curIdx !== -1) {
          state.subtasks[curIdx] = updated;
        }
        showToast('Subtugas diperbarui.', 'success');
      }
      if (actions.emitChanged) {
        emit('tasks:changed', { source: 'subtask-section', action: 'rename', taskId });
      }
    } catch (err) {
      const actions = getPostMutationActions({ succeeded: false, alive: isAlive() });
      if (actions.rollbackUi) {
        const curIdx = state.subtasks.findIndex((s) => s.id === subtask.id);
        if (curIdx !== -1) {
          state.subtasks[curIdx] = prev;
        }
      }
      if (actions.notifyError) {
        showToast(getErrorMessage(err), 'error');
      }
    } finally {
      state.pendingIds.delete(subtask.id);
      if (isAlive()) {
        renderList();
      }
    }
  }

  async function handleDelete(subtask) {
    if (state.pendingIds.has(subtask.id)) return;
    const idx = state.subtasks.findIndex((s) => s.id === subtask.id);
    if (idx === -1) return;

    const prevList = [...state.subtasks];
    state.pendingIds.add(subtask.id);
    state.subtasks.splice(idx, 1);
    renderList();

    try {
      await subtasksApi.remove(subtask.id);
      const actions = getPostMutationActions({ succeeded: true, alive: isAlive() });
      if (actions.updateUi) {
        showToast('Subtugas dihapus.', 'success');
      }
      if (actions.emitChanged) {
        emit('tasks:changed', { source: 'subtask-section', action: 'delete', taskId });
      }
    } catch (err) {
      const actions = getPostMutationActions({ succeeded: false, alive: isAlive() });
      if (actions.rollbackUi) {
        state.subtasks = prevList;
      }
      if (actions.notifyError) {
        showToast(getErrorMessage(err), 'error');
      }
    } finally {
      state.pendingIds.delete(subtask.id);
      if (isAlive()) {
        renderList();
      }
    }
  }

  function renderList() {
    updateProgressUI();
    listRegion.replaceChildren();

    if (state.loading) {
      listRegion.appendChild(createSkeleton(2));
      return;
    }

    if (state.error) {
      listRegion.appendChild(
        createErrorState({
          title: 'Gagal memuat subtugas',
          message: getErrorMessage(state.error),
          onRetry: () => loadSubtasks(),
        })
      );
      return;
    }

    if (state.subtasks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'subtask-empty';
      empty.textContent = 'Belum ada subtugas.';
      listRegion.appendChild(empty);
      return;
    }

    const listEl = document.createElement('div');
    listEl.className = 'subtask-list';

    for (const subtask of sortSubtasks(state.subtasks)) {
      const isPending = state.pendingIds.has(subtask.id);
      const row = document.createElement('div');
      row.className = subtask.is_done ? 'subtask-row subtask-row-done' : 'subtask-row';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = subtask.is_done ? 'task-check task-check-done' : 'task-check';
      checkBtn.disabled = isPending;
      checkBtn.setAttribute('role', 'checkbox');
      checkBtn.setAttribute('aria-checked', subtask.is_done ? 'true' : 'false');
      checkBtn.setAttribute('aria-label', `Tandai subtugas selesai: ${subtask.title}`);

      const circle = document.createElement('span');
      circle.className = 'task-check-circle';
      if (subtask.is_done) {
        circle.appendChild(createIcon('check', { className: 'icon-check-sm' }));
      }
      checkBtn.appendChild(circle);
      checkBtn.addEventListener('click', () => handleToggleDone(subtask));

      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'subtask-title-input';
      titleInput.maxLength = 150;
      titleInput.value = subtask.title;
      titleInput.disabled = isPending;
      titleInput.setAttribute('aria-label', `Judul subtugas: ${subtask.title}`);

      titleInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          titleInput.blur();
        }
      });
      titleInput.addEventListener('blur', () => {
        handleRename(subtask, titleInput.value, titleInput);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn subtask-delete-btn';
      delBtn.disabled = isPending;
      delBtn.setAttribute('aria-label', `Hapus subtugas: ${subtask.title}`);
      delBtn.appendChild(createIcon('close', { className: 'icon-meta' }));
      delBtn.addEventListener('click', () => handleDelete(subtask));

      row.append(checkBtn, titleInput, delBtn);
      listEl.appendChild(row);
    }

    listRegion.appendChild(listEl);
  }

  async function handleAddSubtask() {
    if (state.adding) return;
    addErrorEl.hidden = true;
    addErrorEl.textContent = '';

    if (state.subtasks.length >= MAX_SUBTASKS_PER_TASK) {
      addErrorEl.textContent = `Maksimal ${MAX_SUBTASKS_PER_TASK} subtugas per tugas.`;
      addErrorEl.hidden = false;
      return;
    }

    const validation = validateSubtaskTitle(addInput.value);
    if (!validation.valid) {
      addErrorEl.textContent = validation.error;
      addErrorEl.hidden = false;
      addInput.focus();
      return;
    }

    state.adding = true;
    updateProgressUI();

    try {
      const created = await subtasksApi.create(taskId, [{ title: validation.value }]);
      const actions = getPostMutationActions({ succeeded: true, alive: isAlive() });
      if (actions.updateUi) {
        if (Array.isArray(created)) {
          state.subtasks = sortSubtasks([...state.subtasks, ...created]);
        }
        addInput.value = '';
        renderList();
        addInput.focus();
      }
      if (actions.emitChanged) {
        emit('tasks:changed', { source: 'subtask-section', action: 'create', taskId });
      }
    } catch (err) {
      const actions = getPostMutationActions({ succeeded: false, alive: isAlive() });
      if (actions.notifyError) {
        addErrorEl.textContent = getErrorMessage(err);
        addErrorEl.hidden = false;
      }
    } finally {
      state.adding = false;
      if (isAlive()) {
        updateProgressUI();
      }
    }
  }

  addInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddSubtask();
    }
  });

  async function loadSubtasks() {
    state.loading = true;
    state.error = null;
    renderList();

    try {
      const taskDetail = await tasksApi.get(taskId, { signal: controller.signal });
      if (!isAlive()) return;
      state.subtasks = sortSubtasks(Array.isArray(taskDetail?.subtasks) ? taskDetail.subtasks : []);
      state.error = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !isAlive()) return;
      state.error = err;
    } finally {
      if (isAlive()) {
        state.loading = false;
        renderList();
      }
    }
  }

  loadSubtasks();

  function destroy() {
    disposed = true;
    controller.abort();
  }

  return { element: section, destroy };
}
