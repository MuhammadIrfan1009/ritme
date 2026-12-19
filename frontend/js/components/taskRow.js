import { icon } from './icons.js';
import { openModal } from './modal.js';
import {
  formatCompletedRelative,
  formatDueDateLabel,
  getCategoryLabel,
  getPriorityLabel,
  PRIORITY_SHORT_LABELS,
} from '../utils/taskPresenter.js';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Belum dikerjakan' },
  { value: 'in_progress', label: 'Sedang dikerjakan' },
  { value: 'completed', label: 'Selesai' },
];

/**
 * Creates a To-Do task row element adhering to UI_GUIDELINES (no social elements, textContent only).
 */
export function createTaskRow(
  task,
  { today, showCompletedAt = false, onToggleDone, onStatusSelect, onEdit, onDelete } = {}
) {
  const isCompleted = task.status === 'completed';

  const row = document.createElement('article');
  row.className = isCompleted ? 'task-row task-row-completed' : 'task-row';
  row.dataset.taskId = task.id;

  // 1. Left check circle (>=44x44px hit target)
  const checkBtn = document.createElement('button');
  checkBtn.type = 'button';
  checkBtn.className = isCompleted ? 'task-check task-check-done' : 'task-check';
  checkBtn.setAttribute('role', 'checkbox');
  checkBtn.setAttribute('aria-checked', isCompleted ? 'true' : 'false');
  checkBtn.setAttribute('aria-label', `Tandai selesai: ${task.title}`);

  const circle = document.createElement('span');
  circle.className = 'task-check-circle';
  if (isCompleted) {
    circle.appendChild(icon('check', { size: 14, strokeWidth: 2 }));
  }
  checkBtn.appendChild(circle);

  checkBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    if (typeof onToggleDone === 'function') {
      onToggleDone(task, nextStatus, checkBtn);
    }
  });

  // 2. Center body (title + meta row) — tapping opens edit form
  const bodyBtn = document.createElement('button');
  bodyBtn.type = 'button';
  bodyBtn.className = 'task-row-body';
  bodyBtn.addEventListener('click', () => {
    if (typeof onEdit === 'function') {
      onEdit(task, bodyBtn);
    }
  });

  const titleEl = document.createElement('span');
  titleEl.className = 'task-row-title';
  titleEl.textContent = task.title;

  const metaEl = document.createElement('span');
  metaEl.className = 'task-row-meta';

  // Category chip with tint class
  const catKey = task.category || 'lainnya';
  const catChip = document.createElement('span');
  catChip.className = `task-chip task-chip-cat-${catKey}`;
  catChip.textContent = getCategoryLabel(catKey);
  metaEl.appendChild(catChip);

  // Due date chip OR completed relative label
  if (showCompletedAt && task.status === 'completed') {
    const doneChip = document.createElement('span');
    doneChip.className = 'task-chip';
    doneChip.textContent = formatCompletedRelative(task.completed_at, today);
    metaEl.appendChild(doneChip);
  } else {
    const dueInfo = formatDueDateLabel(task.due_date, today, task.status);
    if (dueInfo) {
      const dueChip = document.createElement('span');
      dueChip.className = dueInfo.isOverdue ? 'task-chip task-chip-danger' : 'task-chip';
      dueChip.textContent = dueInfo.text;
      metaEl.appendChild(dueChip);
    }
  }

  // Priority flag icon + visible short text
  const prioKey = task.priority || 'medium';
  const prioWrap = document.createElement('span');
  prioWrap.className = `task-priority task-priority-${prioKey}`;
  prioWrap.setAttribute('aria-label', getPriorityLabel(prioKey));
  prioWrap.title = getPriorityLabel(prioKey);
  prioWrap.appendChild(icon('flag', { size: 15 }));
  const prioText = document.createElement('span');
  prioText.textContent = PRIORITY_SHORT_LABELS[prioKey] || prioKey;
  prioWrap.appendChild(prioText);
  metaEl.appendChild(prioWrap);

  // In-progress chip (only when in_progress)
  if (task.status === 'in_progress') {
    const progressChip = document.createElement('span');
    progressChip.className = 'task-chip task-chip-accent';
    progressChip.textContent = 'Sedang dikerjakan';
    metaEl.appendChild(progressChip);
  }

  // Subtasks count x/y (only when subtasks_total > 0)
  if (Number(task.subtasks_total) > 0) {
    const subChip = document.createElement('span');
    subChip.className = 'task-chip';
    subChip.textContent = `${task.subtasks_done ?? 0}/${task.subtasks_total}`;
    metaEl.appendChild(subChip);
  }

  bodyBtn.append(titleEl, metaEl);

  // 3. Right "⋯" options button
  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'icon-btn task-more-btn';
  moreBtn.setAttribute('aria-label', 'Opsi tugas');
  moreBtn.textContent = '⋯';

  moreBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    openTaskActionSheet(task, {
      triggerEl: moreBtn,
      onStatusSelect,
      onEdit,
      onDelete,
    });
  });

  row.append(checkBtn, bodyBtn, moreBtn);
  return row;
}

function openTaskActionSheet(task, { triggerEl, onStatusSelect, onEdit, onDelete }) {
  const sheet = document.createElement('div');
  sheet.className = 'action-sheet';

  let modalHandle = null;

  const statusHeading = document.createElement('p');
  statusHeading.className = 'action-sheet-label';
  statusHeading.textContent = 'Ubah status';
  sheet.appendChild(statusHeading);

  for (const opt of STATUS_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      task.status === opt.value
        ? 'action-sheet-item action-sheet-item-active'
        : 'action-sheet-item';

    const label = document.createElement('span');
    label.textContent = opt.label;
    btn.appendChild(label);

    if (task.status === opt.value) {
      btn.appendChild(icon('check', { size: 16 }));
    }

    btn.addEventListener('click', () => {
      modalHandle?.close();
      if (opt.value !== task.status && typeof onStatusSelect === 'function') {
        onStatusSelect(task, opt.value);
      }
    });

    sheet.appendChild(btn);
  }

  const divider = document.createElement('div');
  divider.className = 'action-sheet-divider';
  sheet.appendChild(divider);

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'action-sheet-item';
  editBtn.textContent = 'Ubah';
  editBtn.addEventListener('click', () => {
    modalHandle?.close();
    if (typeof onEdit === 'function') {
      onEdit(task, triggerEl);
    }
  });

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'action-sheet-item action-sheet-item-danger';
  deleteBtn.textContent = 'Hapus';
  deleteBtn.addEventListener('click', () => {
    modalHandle?.close();
    if (typeof onDelete === 'function') {
      onDelete(task, triggerEl);
    }
  });

  sheet.append(editBtn, deleteBtn);

  modalHandle = openModal({
    title: 'Opsi tugas',
    content: sheet,
    triggerEl,
  });
}
