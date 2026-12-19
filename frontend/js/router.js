import { createErrorState } from './components/states.js';
import { getErrorMessage } from './utils/errors.js';
import * as dashboardPage from './pages/dashboard.js';
import * as tasksPage from './pages/tasks.js';
import * as todayPage from './pages/today.js';
import * as upcomingPage from './pages/upcoming.js';
import * as completedPage from './pages/completed.js';
import * as statsPage from './pages/stats.js';
import * as aiPage from './pages/ai.js';
import * as settingsPage from './pages/settings.js';

/**
 * Kontrak Modul Halaman RITME:
 * - Setiap modul halaman mengekspor:
 *     export async function render(container, ctx) // boleh sinkron atau asinkron
 *     export function destroy()                      // opsional, dipanggil sebelum navigasi berikutnya
 * - Router menyediakan `ctx.signal` (AbortSignal baru per navigasi) yang otomatis di-abort
 *   saat berpindah halaman atau `stop()`, serta `ctx.isCurrent()` untuk mengecek apakah
 *   navigasi masih aktif sebelum menulis ke DOM secara asinkron.
 * - Jika `render()` melempar error (bukan AbortError), router menampilkan error state "Coba lagi".
 */
export const ROUTES = Object.freeze({
  '#/dashboard': { title: 'Beranda', module: dashboardPage },
  '#/today': { title: 'Hari Ini', module: todayPage },
  '#/upcoming': { title: 'Mendatang', module: upcomingPage },
  '#/tasks': { title: 'Semua Tugas', module: tasksPage },
  '#/completed': { title: 'Selesai', module: completedPage },
  '#/stats': { title: 'Statistik', module: statsPage },
  '#/ai': { title: 'Asisten AI', module: aiPage },
  '#/settings': { title: 'Pengaturan', module: settingsPage },
});

const DEFAULT_HASH = '#/dashboard';

export function resolveRoute(hash) {
  const normalized = (hash || '').split('?')[0];
  if (ROUTES[normalized]) {
    return { hash: normalized, ...ROUTES[normalized] };
  }
  return { hash: DEFAULT_HASH, ...ROUTES[DEFAULT_HASH] };
}

export function createRouter({ container, pageTitleEl, getContext, onNavigate }) {
  let currentModule = null;
  let currentAbortController = null;
  let activeNavToken = 0;

  function teardownCurrent() {
    if (currentAbortController) {
      currentAbortController.abort();
      currentAbortController = null;
    }
    if (currentModule && typeof currentModule.destroy === 'function') {
      currentModule.destroy();
    }
    currentModule = null;
  }

  async function renderCurrentRoute() {
    const rawHash = window.location.hash.split('?')[0];
    if (!rawHash || !ROUTES[rawHash]) {
      window.location.replace(DEFAULT_HASH);
      return;
    }

    activeNavToken += 1;
    const navToken = activeNavToken;

    teardownCurrent();

    const route = resolveRoute(rawHash);
    const controller = new AbortController();
    currentAbortController = controller;
    currentModule = route.module;

    const pageEl = document.createElement('div');
    pageEl.className = 'page-view';
    container.replaceChildren(pageEl);
    document.title = `${route.title} — RITME`;
    if (pageTitleEl) {
      pageTitleEl.textContent = route.title;
    }

    if (typeof onNavigate === 'function') {
      onNavigate(route.hash);
    }

    const navCtx = {
      ...getContext(),
      signal: controller.signal,
      isCurrent: () => navToken === activeNavToken && !controller.signal.aborted,
    };

    try {
      await route.module.render(pageEl, navCtx);
      if (navToken !== activeNavToken || controller.signal.aborted) {
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError' || navToken !== activeNavToken || controller.signal.aborted) {
        return;
      }
      pageEl.replaceChildren(
        createErrorState({
          title: 'Gagal memuat halaman',
          message: getErrorMessage(err),
          onRetry: () => renderCurrentRoute(),
        })
      );
    }
  }

  function start() {
    window.addEventListener('hashchange', renderCurrentRoute);
    renderCurrentRoute();
  }

  function stop() {
    window.removeEventListener('hashchange', renderCurrentRoute);
    activeNavToken += 1;
    teardownCurrent();
  }

  return { start, stop };
}
