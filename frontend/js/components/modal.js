import { createIcon } from './icons.js';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const modalStack = [];
let overlayStateListener = null;

export function setOverlayStateListener(listener) {
  overlayStateListener = typeof listener === 'function' ? listener : null;
}

export function hasOpenOverlay() {
  return modalStack.length > 0;
}

function syncBodyScrollAndOverlayState() {
  const isOpen = modalStack.length > 0;
  document.body.classList.toggle('scroll-locked', isOpen);
  if (overlayStateListener) {
    overlayStateListener(isOpen);
  }
}

function handleTopModalKeyDown(event) {
  if (modalStack.length === 0) return;
  const top = modalStack[modalStack.length - 1];

  if (event.key === 'Escape') {
    event.preventDefault();
    top.close();
    return;
  }

  if (event.key === 'Tab') {
    const focusables = top.getFocusable();
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

document.addEventListener('keydown', handleTopModalKeyDown);

function createStackedOverlay({
  title,
  content,
  footer,
  role = 'dialog',
  variant = 'modal',
  onBeforeClose,
  onClose,
  triggerEl,
} = {}) {
  const returnFocusEl =
    triggerEl instanceof HTMLElement
      ? triggerEl
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

  const backdrop = document.createElement('div');
  backdrop.className =
    variant === 'drawer' ? 'modal-backdrop modal-backdrop-drawer' : 'modal-backdrop';

  const dialog = document.createElement('div');
  dialog.className = variant === 'drawer' ? 'drawer-dialog' : 'modal-dialog';
  dialog.setAttribute('role', role);
  dialog.setAttribute('aria-modal', 'true');

  const titleId = `modal-title-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  const header = document.createElement('div');
  header.className = 'modal-header';

  const heading = document.createElement('h2');
  heading.id = titleId;
  heading.className = 'modal-title';
  heading.textContent = title || 'Dialog';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.setAttribute('aria-label', 'Tutup');
  closeBtn.appendChild(createIcon('close'));

  header.append(heading, closeBtn);

  const body = document.createElement('div');
  body.className = 'modal-body';
  if (content instanceof Node) {
    body.appendChild(content);
  } else if (typeof content === 'string') {
    const p = document.createElement('p');
    p.textContent = content;
    body.appendChild(p);
  }

  dialog.append(header, body);

  if (footer instanceof Node) {
    const footerWrap = document.createElement('div');
    footerWrap.className = 'modal-footer';
    footerWrap.appendChild(footer);
    dialog.appendChild(footerWrap);
  }

  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  function getFocusable() {
    return Array.from(dialog.querySelectorAll(FOCUSABLE_SELECTOR));
  }

  let closed = false;
  let closingInProgress = false;
  const entry = {
    close: requestClose,
    forceClose,
    getFocusable,
  };

  function forceClose() {
    if (closed) return;
    closed = true;

    const index = modalStack.indexOf(entry);
    if (index !== -1) {
      modalStack.splice(index, 1);
    }

    backdrop.removeEventListener('click', handleBackdropClick);
    backdrop.remove();
    syncBodyScrollAndOverlayState();

    if (returnFocusEl && document.contains(returnFocusEl)) {
      returnFocusEl.focus();
    }
    if (typeof onClose === 'function') {
      onClose();
    }
  }

  async function requestClose() {
    if (closed || closingInProgress) return;
    if (typeof onBeforeClose === 'function') {
      closingInProgress = true;
      try {
        const allow = await onBeforeClose();
        if (!allow) {
          return;
        }
      } finally {
        closingInProgress = false;
      }
    }
    forceClose();
  }

  function handleBackdropClick(event) {
    if (event.target === backdrop) {
      requestClose();
    }
  }

  modalStack.push(entry);
  syncBodyScrollAndOverlayState();

  closeBtn.addEventListener('click', requestClose);
  backdrop.addEventListener('click', handleBackdropClick);

  const focusables = getFocusable();
  const initialFocus =
    focusables.find((el) => el !== closeBtn) || focusables[0] || closeBtn;
  initialFocus.focus();

  return { close: forceClose, requestClose, dialog, body };
}

export function openModal(options = {}) {
  return createStackedOverlay({ ...options, variant: 'modal' });
}

export function openDrawer(options = {}) {
  return createStackedOverlay({ ...options, variant: 'drawer', role: 'dialog' });
}
