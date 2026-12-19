(function () {
  var STORAGE_KEY = 'ritme-theme';
  var THEME_COLORS = { dark: '#060708', light: '#E9E7E1' };

  function resolve(pref, prefersDark) {
    if (pref === 'dark' || pref === 'light') return pref;
    return prefersDark ? 'dark' : 'light';
  }

  var pref = 'system';
  try {
    var stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      pref = stored;
    }
  } catch (e) {
    pref = 'system';
  }

  var prefersDark = false;
  try {
    prefersDark = Boolean(
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  } catch (e) {
    prefersDark = false;
  }

  var effective = resolve(pref, prefersDark);
  document.documentElement.dataset.theme = effective;

  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_COLORS[effective]);
  }
})();
