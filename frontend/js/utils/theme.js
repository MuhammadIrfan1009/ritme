export const THEME_STORAGE_KEY = 'ritme-theme';
export const VALID_PREFERENCES = Object.freeze(['light', 'dark', 'system']);

const THEME_COLORS = Object.freeze({
  dark: '#060708',
  light: '#E9E7E1',
});

const TRANSITION_CLASS = 'theme-transitioning';
const TRANSITION_DURATION_MS = 250;

let transitionTimer = null;
let listenersInitialized = false;

/**
 * Pure helper: resolves effective theme ('dark' | 'light') from preference and OS state.
 */
export function resolveTheme(preference, systemPrefersDark) {
  if (preference === 'dark' || preference === 'light') {
    return preference;
  }
  return systemPrefersDark ? 'dark' : 'light';
}

function getSystemPrefersDark() {
  try {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  } catch {
    return false;
  }
}

function prefersReducedMotion() {
  try {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function getPreference() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (VALID_PREFERENCES.includes(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors (e.g. restricted private mode)
  }
  return 'system';
}

function updateThemeColorMeta(effectiveTheme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && THEME_COLORS[effectiveTheme]) {
    meta.setAttribute('content', THEME_COLORS[effectiveTheme]);
  }
}

function triggerThemeTransition() {
  if (prefersReducedMotion()) return;
  const root = document.documentElement;
  root.classList.add(TRANSITION_CLASS);
  if (transitionTimer) {
    clearTimeout(transitionTimer);
  }
  transitionTimer = setTimeout(() => {
    root.classList.remove(TRANSITION_CLASS);
    transitionTimer = null;
  }, TRANSITION_DURATION_MS);
}

export function applyTheme(preference, { animate = false } = {}) {
  const validPref = VALID_PREFERENCES.includes(preference) ? preference : 'system';
  const effective = resolveTheme(validPref, getSystemPrefersDark());

  if (animate) {
    triggerThemeTransition();
  }

  document.documentElement.dataset.theme = effective;
  updateThemeColorMeta(effective);

  document.dispatchEvent(
    new CustomEvent('theme:changed', {
      detail: {
        preference: validPref,
        theme: effective,
      },
    })
  );

  return effective;
}

export function setPreference(value) {
  const nextPref = VALID_PREFERENCES.includes(value) ? value : 'system';
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextPref);
  } catch {
    // Ignore storage access errors; still apply theme in memory
  }
  return applyTheme(nextPref, { animate: true });
}

export function initThemeListeners() {
  if (listenersInitialized) return;
  listenersInitialized = true;

  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (getPreference() === 'system') {
        applyTheme('system', { animate: false });
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleMediaChange);
    }
  } catch {
    // Ignore matchMedia errors
  }

  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      const nextPref = VALID_PREFERENCES.includes(event.newValue)
        ? event.newValue
        : 'system';
      applyTheme(nextPref, { animate: true });
    }
  });
}
