import { openModal } from './modal.js';

/**
 * Opens a confirmation modal and resolves to true (confirmed) or false (cancelled).
 */
export function openConfirmDialog({
  title = 'Konfirmasi',
  message = 'Apakah Anda yakin ingin melanjutkan?',
  confirmText = 'Ya, lanjutkan',
  cancelText = 'Batal',
  danger = false,
  triggerEl,
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const body = document.createElement('p');
    body.className = 'confirm-message';
    body.textContent = message;

    const footer = document.createElement('div');
    footer.className = 'confirm-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-secondary';
    cancelBtn.textContent = cancelText;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = danger ? 'btn btn-danger-solid' : 'btn btn-primary';
    confirmBtn.textContent = confirmText;

    footer.append(cancelBtn, confirmBtn);

    const modal = openModal({
      title,
      content: body,
      footer,
      role: 'alertdialog',
      triggerEl,
      onClose: () => settle(false),
    });

    cancelBtn.addEventListener('click', () => {
      settle(false);
      modal.close();
    });

    confirmBtn.addEventListener('click', () => {
      settle(true);
      modal.close();
    });
  });
}
