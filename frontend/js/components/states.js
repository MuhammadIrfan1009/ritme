import { icon } from './icons.js';

export function createSkeleton(count = 3) {
  const wrap = document.createElement('div');
  wrap.className = 'skeleton-list';
  wrap.setAttribute('aria-busy', 'true');
  wrap.setAttribute('aria-label', 'Memuat data');

  for (let i = 0; i < count; i += 1) {
    const item = document.createElement('div');
    item.className = 'skeleton-card';

    const lineTitle = document.createElement('div');
    lineTitle.className = 'skeleton-line skeleton-line-lg';

    const lineMeta = document.createElement('div');
    lineMeta.className = 'skeleton-line skeleton-line-sm';

    item.append(lineTitle, lineMeta);
    wrap.appendChild(item);
  }

  return wrap;
}

const VALID_STATE_ICONS = new Set([
  'home',
  'list',
  'sun',
  'cal',
  'check',
  'chart',
  'gear',
  'search',
  'plus',
  'spark',
  'clock',
  'flag',
  'play',
]);

export function createEmptyState({ title, description, actionLabel, onAction, iconName = 'list' } = {}) {
  const box = document.createElement('section');
  box.className = 'state-box';

  const resolvedIcon = VALID_STATE_ICONS.has(iconName) ? iconName : 'list';
  const iconWrap = document.createElement('div');
  iconWrap.className = 'state-icon';
  iconWrap.appendChild(icon(resolvedIcon, { size: 24 }));

  const heading = document.createElement('h2');
  heading.className = 'state-title';
  heading.textContent = title || 'Belum ada data';

  box.append(iconWrap, heading);

  if (description) {
    const desc = document.createElement('p');
    desc.className = 'state-desc';
    desc.textContent = description;
    box.appendChild(desc);
  }

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary state-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', onAction);
    box.appendChild(btn);
  }

  return box;
}

export function createErrorState({ title = 'Gagal memuat data', message, onRetry } = {}) {
  const box = document.createElement('section');
  box.className = 'state-box state-box-error';
  box.setAttribute('role', 'alert');

  const iconWrap = document.createElement('div');
  iconWrap.className = 'state-icon state-icon-error';
  iconWrap.appendChild(icon('flag', { size: 24 }));

  const heading = document.createElement('h2');
  heading.className = 'state-title';
  heading.textContent = title;

  const desc = document.createElement('p');
  desc.className = 'state-desc';
  desc.textContent = message || 'Terjadi gangguan saat mengambil data.';

  box.append(iconWrap, heading, desc);

  if (typeof onRetry === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-secondary state-action';
    retryBtn.textContent = 'Coba lagi';
    retryBtn.addEventListener('click', onRetry);
    box.appendChild(retryBtn);
  }

  return box;
}
