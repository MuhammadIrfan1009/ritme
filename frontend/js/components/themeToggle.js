import { getPreference, resolveTheme, setPreference } from '../utils/theme.js';
import { icon } from './icons.js';

const THEME_OPTIONS = Object.freeze([
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
  { value: 'system', label: 'Sistem' },
]);

function getEffectiveTheme() {
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === 'light' || fromDom === 'dark') {
    return fromDom;
  }
  const prefersDark =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;
  return resolveTheme(getPreference(), prefersDark);
}

/**
 * Creates a compact sun/moon circular icon toggle button for the sidebar footer.
 * Flips between 'light' and 'dark'. Full 'Terang / Gelap / Sistem' stays in #/settings.
 * Returns { element, destroy }.
 */
export function createThemeIconToggle({ className = '' } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className ? `icon-btn theme-icon-btn ${className}` : 'icon-btn theme-icon-btn';

  function syncIcon() {
    const current = getEffectiveTheme();
    const isDark = current === 'dark';
    const nextLabel = isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
    btn.setAttribute('aria-label', nextLabel);
    btn.title = nextLabel;
    btn.setAttribute('aria-pressed', isDark ? 'false' : 'true');

    if (isDark) {
      btn.replaceChildren(icon('sun', { size: 20 }));
    } else {
      const moon = document.createElement('span');
      moon.setAttribute('aria-hidden', 'true');
      moon.textContent = '☾';
      btn.replaceChildren(moon);
    }
  }

  btn.addEventListener('click', () => {
    const current = getEffectiveTheme();
    setPreference(current === 'dark' ? 'light' : 'dark');
  });

  syncIcon();

  function onThemeChanged() {
    syncIcon();
  }

  document.addEventListener('theme:changed', onThemeChanged);

  function destroy() {
    document.removeEventListener('theme:changed', onThemeChanged);
  }

  return { element: btn, destroy };
}

/**
 * Creates a 3-way segmented control for theme selection (Terang / Gelap / Sistem).
 * Returns { element, destroy }.
 */
export function createThemeToggle({ className = '' } = {}) {
  const group = document.createElement('div');
  group.className = className ? `theme-toggle ${className}` : 'theme-toggle';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Pilih tema tampilan');

  const buttons = [];

  function syncPressed(activePref) {
    for (const btn of buttons) {
      const isSelected = btn.dataset.themeValue === activePref;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    }
  }

  THEME_OPTIONS.forEach((opt, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle-btn';
    btn.dataset.themeValue = opt.value;
    btn.textContent = opt.label;

    btn.addEventListener('click', () => {
      setPreference(opt.value);
    });

    btn.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        buttons[(index + 1) % buttons.length].focus();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        buttons[(index - 1 + buttons.length) % buttons.length].focus();
      }
    });

    buttons.push(btn);
    group.appendChild(btn);
  });

  syncPressed(getPreference());

  function onThemeChanged(event) {
    syncPressed(event?.detail?.preference || getPreference());
  }

  document.addEventListener('theme:changed', onThemeChanged);

  function destroy() {
    document.removeEventListener('theme:changed', onThemeChanged);
  }

  return { element: group, destroy };
}
