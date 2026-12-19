import * as tasksApi from '../api/tasks.js';
import { openConfirmDialog } from '../components/confirmDialog.js';
import { showToast } from '../components/toast.js';
import { emit } from './events.js';
import { getErrorMessage } from './errors.js';

/**
 * Shared status change handler with optimistic UI, rollback, "Urungkan" toast,
 * and single 'tasks:changed' emission.
 */
export async function performStatusChange({
  task,
  nextStatus,
  ctx,
  source,
  applyOptimistic,
  rollbackOptimistic,
  onAfterSuccess,
  showUndo = false,
}) {
  const previousStatus = task.status;
  if (typeof applyOptimistic === 'function') {
    applyOptimistic(task, nextStatus);
  }

  try {
    const serverTask = await tasksApi.patchStatus(task.id, nextStatus);
    if (!ctx.isCurrent()) return;

    if (typeof onAfterSuccess === 'function') {
      onAfterSuccess(serverTask);
    }

    emit('tasks:changed', { source, action: 'status', task: serverTask });

    if (showUndo) {
      const toastLabel = nextStatus === 'completed' ? 'Tugas selesai' : 'Status diperbarui';
      showToast(toastLabel, 'success', {
        duration: 5000,
        actionLabel: 'Urungkan',
        onAction: () => {
          performStatusChange({
            task: serverTask,
            nextStatus: previousStatus,
            ctx,
            source,
            applyOptimistic,
            rollbackOptimistic,
            onAfterSuccess,
            showUndo: false,
          });
        },
      });
    }
  } catch (err) {
    if (!ctx.isCurrent()) return;
    if (typeof rollbackOptimistic === 'function') {
      rollbackOptimistic(task);
    }
    showToast(getErrorMessage(err), 'error');
  }
}

/**
 * Shared delete handler with confirmDialog and single 'tasks:changed' emission.
 */
export async function performTaskDelete({ task, triggerEl, ctx, source, onDeleted }) {
  const confirmed = await openConfirmDialog({
    title: 'Hapus tugas?',
    message: `Tugas "${task.title}" akan dihapus permanen beserta seluruh subtask-nya.`,
    confirmText: 'Hapus',
    cancelText: 'Batal',
    danger: true,
    triggerEl,
  });
  if (!confirmed || !ctx.isCurrent()) return;

  try {
    await tasksApi.remove(task.id);
    if (!ctx.isCurrent()) return;

    if (typeof onDeleted === 'function') {
      onDeleted(task);
    }
    showToast('Tugas dihapus.', 'success');
    emit('tasks:changed', { source, action: 'delete', id: task.id });
  } catch (err) {
    if (!ctx.isCurrent()) return;
    showToast(getErrorMessage(err), 'error');
  }
}
