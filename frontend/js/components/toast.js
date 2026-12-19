const DEFAULT_DURATION_MS = 3500;

let regionEl = null;

function ensureToastRegion() {
  if (regionEl && document.body.contains(regionEl)) {
    return regionEl;
  }
  regionEl = document.getElementById('toast-region');
  if (!regionEl) {
    regionEl = document.createElement('div');
    regionEl.id = 'toast-region';
    regionEl.className = 'toast-region';
    regionEl.setAttribute('aria-live', 'polite');
    regionEl.setAttribute('aria-atomic', 'false');
    document.body.appendChild(regionEl);
  }
  return regionEl;
}

/**
 * Displays an accessible toast notification with optional action button (e.g. "Urungkan").
 * @param {string} message
 * @param {'info'|'success'|'warning'|'error'} [type='info']
 * @param {{ duration?: number, actionLabel?: string, onAction?: () => void }} [options]
 */
export function showToast(message, type = 'info', options = {}) {
  const container = ensureToastRegion();
  const duration = Number.isFinite(options?.duration) ? options.duration : DEFAULT_DURATION_MS;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.className = 'toast-message';
  text.textContent = message;
  toast.appendChild(text);

  let timerId = null;
  const dismiss = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    toast.remove();
  };

  if (options?.actionLabel && typeof options?.onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = options.actionLabel;
    actionBtn.addEventListener('click', () => {
      dismiss();
      options.onAction();
    });
    toast.appendChild(actionBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', dismiss);

  toast.appendChild(closeBtn);
  container.appendChild(toast);

  timerId = setTimeout(dismiss, duration);
  return dismiss;
}
