import { create as createTask, update as updateTask } from '../api/tasks.js';
import { openModal } from './modal.js';
import { createSubtaskSection } from './subtaskSection.js';
import { openConfirmDialog } from './confirmDialog.js';
import { showToast } from './toast.js';
import { setButtonLoading } from '../utils/dom.js';
import { emit } from '../utils/events.js';
import { getErrorMessage, getValidationFieldErrors } from '../utils/errors.js';
import { validateTaskInput } from '../utils/taskValidation.js';

const CATEGORY_OPTIONS = [
  { value: 'akademik', label: 'Akademik' },
  { value: 'pekerjaan', label: 'Pekerjaan' },
  { value: 'personal', label: 'Personal' },
  { value: 'lainnya', label: 'Lainnya' },
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Rendah' },
  { value: 'medium', label: 'Sedang' },
  { value: 'high', label: 'Tinggi' },
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Belum dikerjakan' },
  { value: 'in_progress', label: 'Sedang dikerjakan' },
  { value: 'completed', label: 'Selesai' },
];

/**
 * Opens the Add/Edit Task modal/bottom sheet.
 */
export function openTaskForm({ task = null, initialTitle = '', triggerEl, onSaved } = {}) {
  const isEdit = Boolean(task && task.id);

  const initialValues = {
    title: isEdit ? task.title || '' : initialTitle || '',
    description: isEdit ? task.description || '' : '',
    category: isEdit ? task.category || 'lainnya' : 'lainnya',
    priority: isEdit ? task.priority || 'medium' : 'medium',
    due_date: isEdit && task.due_date ? String(task.due_date).slice(0, 10) : '',
    status: isEdit ? task.status || 'pending' : 'pending',
  };

  const form = document.createElement('form');
  form.className = 'form task-form';
  form.noValidate = true;

  const formErrorEl = document.createElement('div');
  formErrorEl.className = 'alert alert-error';
  formErrorEl.setAttribute('role', 'alert');
  formErrorEl.hidden = true;
  form.appendChild(formErrorEl);

  const fieldRefs = {};

  function createField({ id, name, labelText, counterMax = 0, controlEl, extraEl }) {
    const wrap = document.createElement('div');
    wrap.className = 'field';

    const labelRow = document.createElement('div');
    labelRow.className = 'field-label-row';

    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = labelText;
    labelRow.appendChild(label);

    let counterEl = null;
    if (counterMax > 0) {
      counterEl = document.createElement('span');
      counterEl.className = 'field-counter';
      counterEl.textContent = `${controlEl.value.length}/${counterMax}`;
      labelRow.appendChild(counterEl);
    }

    const errorEl = document.createElement('span');
    errorEl.id = `${id}-error`;
    errorEl.className = 'field-error';
    errorEl.hidden = true;

    wrap.append(labelRow);
    if (extraEl) {
      wrap.append(extraEl);
    } else {
      wrap.append(controlEl);
    }
    wrap.append(errorEl);

    fieldRefs[name] = { control: controlEl, error: errorEl, counter: counterEl, max: counterMax };
    return wrap;
  }

  // Title
  const titleInput = document.createElement('input');
  titleInput.id = 'task-title';
  titleInput.name = 'title';
  titleInput.type = 'text';
  titleInput.className = 'input';
  titleInput.maxLength = 150;
  titleInput.required = true;
  titleInput.placeholder = 'Apa yang perlu dikerjakan?';
  titleInput.value = initialValues.title;

  // Description
  const descInput = document.createElement('textarea');
  descInput.id = 'task-description';
  descInput.name = 'description';
  descInput.className = 'input task-textarea';
  descInput.rows = 3;
  descInput.maxLength = 2000;
  descInput.placeholder = 'Catatan tambahan (opsional)';
  descInput.value = initialValues.description;

  // Category
  const catSelect = document.createElement('select');
  catSelect.id = 'task-category';
  catSelect.name = 'category';
  catSelect.className = 'input';
  for (const opt of CATEGORY_OPTIONS) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    catSelect.appendChild(o);
  }
  catSelect.value = initialValues.category;

  // Priority
  const prioSelect = document.createElement('select');
  prioSelect.id = 'task-priority';
  prioSelect.name = 'priority';
  prioSelect.className = 'input';
  for (const opt of PRIORITY_OPTIONS) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    prioSelect.appendChild(o);
  }
  prioSelect.value = initialValues.priority;

  // Due date + Clear button
  const dateInput = document.createElement('input');
  dateInput.id = 'task-due-date';
  dateInput.name = 'due_date';
  dateInput.type = 'date';
  dateInput.className = 'input';
  dateInput.value = initialValues.due_date;

  const clearDateBtn = document.createElement('button');
  clearDateBtn.type = 'button';
  clearDateBtn.className = 'btn btn-secondary task-date-clear';
  clearDateBtn.textContent = 'Hapus tanggal';
  clearDateBtn.addEventListener('click', () => {
    dateInput.value = '';
  });

  const dateGroup = document.createElement('div');
  dateGroup.className = 'task-date-group';
  dateGroup.append(dateInput, clearDateBtn);

  // Status
  const statusSelect = document.createElement('select');
  statusSelect.id = 'task-status';
  statusSelect.name = 'status';
  statusSelect.className = 'input';
  for (const opt of STATUS_OPTIONS) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    statusSelect.appendChild(o);
  }
  statusSelect.value = initialValues.status;

  const twoCol = document.createElement('div');
  twoCol.className = 'task-form-grid';
  twoCol.append(
    createField({ id: 'task-category', name: 'category', labelText: 'Kategori', controlEl: catSelect }),
    createField({ id: 'task-priority', name: 'priority', labelText: 'Prioritas', controlEl: prioSelect })
  );

  form.append(
    createField({ id: 'task-title', name: 'title', labelText: 'Judul', counterMax: 150, controlEl: titleInput }),
    createField({ id: 'task-description', name: 'description', labelText: 'Deskripsi', counterMax: 2000, controlEl: descInput }),
    twoCol,
    createField({ id: 'task-due-date', name: 'due_date', labelText: 'Tanggal jatuh tempo', controlEl: dateInput, extraEl: dateGroup }),
    createField({ id: 'task-status', name: 'status', labelText: 'Status', controlEl: statusSelect })
  );

  // Footer actions
  const footer = document.createElement('div');
  footer.className = 'confirm-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn-secondary';
  cancelBtn.textContent = 'Batal';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'btn btn-primary';
  saveBtn.textContent = isEdit ? 'Simpan perubahan' : 'Simpan tugas';

  footer.append(cancelBtn, saveBtn);

  function updateCounter(name) {
    const ref = fieldRefs[name];
    if (ref?.counter) {
      ref.counter.textContent = `${ref.control.value.length}/${ref.max}`;
    }
  }

  titleInput.addEventListener('input', () => updateCounter('title'));
  descInput.addEventListener('input', () => updateCounter('description'));

  function getSnapshot() {
    return {
      title: titleInput.value,
      description: descInput.value,
      category: catSelect.value,
      priority: prioSelect.value,
      due_date: dateInput.value,
      status: statusSelect.value,
    };
  }

  function isDirty() {
    const cur = getSnapshot();
    return Object.keys(initialValues).some((k) => cur[k] !== initialValues[k]);
  }

  function clearErrors() {
    formErrorEl.hidden = true;
    formErrorEl.textContent = '';
    for (const ref of Object.values(fieldRefs)) {
      ref.control.removeAttribute('aria-invalid');
      ref.control.removeAttribute('aria-describedby');
      ref.error.hidden = true;
      ref.error.textContent = '';
    }
  }

  function applyFieldErrors(errorsMap) {
    let firstInvalid = null;
    for (const [field, msg] of Object.entries(errorsMap)) {
      const ref = fieldRefs[field];
      if (!ref) continue;
      ref.control.setAttribute('aria-invalid', 'true');
      ref.control.setAttribute('aria-describedby', ref.error.id);
      ref.error.textContent = msg;
      ref.error.hidden = false;
      if (!firstInvalid) {
        firstInvalid = ref.control;
      }
    }
    if (firstInvalid) {
      firstInvalid.focus();
    }
  }

  let submitting = false;
  let savedSuccessfully = false;
  let modalHandle = null;

  async function handleSubmit() {
    if (submitting) return;
    clearErrors();

    const validation = validateTaskInput(getSnapshot());
    if (!validation.valid) {
      applyFieldErrors(validation.errors);
      return;
    }

    submitting = true;
    const defaultLabel = isEdit ? 'Simpan perubahan' : 'Simpan tugas';
    setButtonLoading(saveBtn, true, 'Menyimpan...', defaultLabel);
    cancelBtn.disabled = true;

    try {
      const savedTask = isEdit
        ? await updateTask(task.id, validation.data)
        : await createTask(validation.data);

      savedSuccessfully = true;
      modalHandle?.close();
      showToast(isEdit ? 'Tugas diperbarui.' : 'Tugas ditambahkan.', 'success');
      emit('tasks:changed', { action: isEdit ? 'update' : 'create', task: savedTask });
      if (typeof onSaved === 'function') {
        onSaved(savedTask);
      }
    } catch (err) {
      const fieldErrors = getValidationFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) {
        applyFieldErrors(fieldErrors);
      } else {
        formErrorEl.textContent = getErrorMessage(err);
        formErrorEl.hidden = false;
      }
    } finally {
      submitting = false;
      cancelBtn.disabled = false;
      setButtonLoading(saveBtn, false, 'Menyimpan...', defaultLabel);
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    handleSubmit();
  });

  titleInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleSubmit();
    }
  });

  saveBtn.addEventListener('click', (event) => {
    event.preventDefault();
    handleSubmit();
  });

  cancelBtn.addEventListener('click', () => {
    modalHandle?.requestClose();
  });

  let subtaskHandle = null;
  const contentWrap = document.createElement('div');
  contentWrap.className = 'task-modal-content';
  contentWrap.appendChild(form);

  if (isEdit) {
    subtaskHandle = createSubtaskSection({ taskId: task.id });
    contentWrap.appendChild(subtaskHandle.element);
  } else {
    const note = document.createElement('p');
    note.className = 'subtask-create-note';
    note.textContent = 'Subtugas dapat ditambahkan setelah tugas disimpan.';
    contentWrap.appendChild(note);
  }

  modalHandle = openModal({
    title: isEdit ? 'Ubah Tugas' : 'Tambah Tugas',
    content: contentWrap,
    footer,
    triggerEl,
    onClose: () => {
      subtaskHandle?.destroy();
    },
    onBeforeClose: async () => {
      if (submitting) return false;
      if (savedSuccessfully || !isDirty()) return true;
      return openConfirmDialog({
        title: 'Buang perubahan?',
        message: 'Ada perubahan yang belum disimpan. Yakin ingin menutup form?',
        confirmText: 'Tutup',
        cancelText: 'Lanjut mengedit',
        danger: true,
      });
    },
  });

  return modalHandle;
}
