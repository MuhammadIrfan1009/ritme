import { requireAuth, logout } from './auth/session.js';
import { get as getProfile } from './api/profile.js';
import { get as getStats } from './api/stats.js';
import { createRouter } from './router.js';
import { createIcon } from './components/icons.js';
import { openDrawer, setOverlayStateListener } from './components/modal.js';
import { openTaskForm } from './components/taskForm.js';
import { showToast } from './components/toast.js';
import { createErrorState } from './components/states.js';
import { todayInTimezone } from './utils/date.js';
import { getErrorMessage } from './utils/errors.js';
import { emit, subscribe } from './utils/events.js';

const SIDEBAR_ITEMS = [
  { id: 'dashboard', hash: '#/dashboard', label: 'Beranda', icon: 'dashboard' },
  { id: 'today', hash: '#/today', label: 'Hari Ini', icon: 'today' },
  { id: 'upcoming', hash: '#/upcoming', label: 'Mendatang', icon: 'upcoming' },
  { id: 'tasks', hash: '#/tasks', label: 'Semua', icon: 'tasks' },
  { id: 'completed', hash: '#/completed', label: 'Selesai', icon: 'completed' },
  { id: 'stats', hash: '#/stats', label: 'Statistik', icon: 'stats' },
  { id: 'ai', hash: '#/ai', label: 'Asisten AI', icon: 'ai' },
  { id: 'settings', hash: '#/settings', label: 'Pengaturan', icon: 'settings' },
];

const BOTTOM_TAB_ITEMS = [
  { id: 'dashboard', hash: '#/dashboard', label: 'Beranda', icon: 'dashboard' },
  { id: 'today', hash: '#/today', label: 'Hari Ini', icon: 'today' },
  { id: 'upcoming', hash: '#/upcoming', label: 'Mendatang', icon: 'upcoming' },
  { id: 'tasks', hash: '#/tasks', label: 'Semua', icon: 'tasks' },
  { id: 'completed', hash: '#/completed', label: 'Selesai', icon: 'completed' },
];

const DRAWER_ITEMS = [
  { hash: '#/stats', label: 'Statistik', icon: 'stats' },
  { hash: '#/ai', label: 'Asisten AI', icon: 'ai', badge: 'Segera hadir' },
  { hash: '#/settings', label: 'Pengaturan', icon: 'settings' },
];

const bottomTabRegistry = new Map();

/**
 * Updates the badge count on a mobile bottom navigation tab.
 * @param {string} tabId - e.g. 'dashboard', 'today', 'upcoming', 'tasks', 'completed'
 * @param {number} count
 */
export function setBadge(tabId, count) {
  const entry = bottomTabRegistry.get(tabId);
  if (!entry) return;

  const numeric = Number(count) || 0;
  if (numeric <= 0) {
    entry.badgeEl.hidden = true;
    entry.badgeEl.textContent = '';
    entry.link.setAttribute('aria-label', entry.label);
    return;
  }

  const display = numeric > 99 ? '99+' : String(numeric);
  entry.badgeEl.textContent = display;
  entry.badgeEl.hidden = false;
  entry.link.setAttribute('aria-label', `${entry.label}, ${display} tugas perlu perhatian`);
}

function buildNavLinks() {
  const sidebarNav = document.getElementById('sidebar-nav');
  const bottomNav = document.getElementById('bottom-nav');

  sidebarNav.replaceChildren();
  for (const item of SIDEBAR_ITEMS) {
    const link = document.createElement('a');
    link.href = item.hash;
    link.className = 'nav-item';
    link.dataset.route = item.hash;
    link.dataset.icon = item.icon;
    link.setAttribute('aria-label', item.label);
    link.title = item.label;

    const iconSlot = document.createElement('span');
    iconSlot.className = 'tab-icon-wrap';
    iconSlot.appendChild(createIcon(item.icon));

    const label = document.createElement('span');
    label.className = 'nav-label';
    label.textContent = item.label;

    link.append(iconSlot, label);
    sidebarNav.appendChild(link);
  }

  bottomNav.replaceChildren();
  bottomTabRegistry.clear();
  for (const item of BOTTOM_TAB_ITEMS) {
    const link = document.createElement('a');
    link.href = item.hash;
    link.className = 'bottom-nav-item';
    link.dataset.route = item.hash;
    link.dataset.icon = item.icon;
    link.setAttribute('aria-label', item.label);
    link.title = item.label;

    const iconWrap = document.createElement('span');
    iconWrap.className = 'tab-icon-wrap';
    iconWrap.appendChild(createIcon(item.icon, { filled: false }));

    const badgeEl = document.createElement('span');
    badgeEl.className = 'tab-badge';
    badgeEl.hidden = true;

    iconWrap.appendChild(badgeEl);
    link.appendChild(iconWrap);
    bottomNav.appendChild(link);

    bottomTabRegistry.set(item.id, {
      link,
      iconWrap,
      badgeEl,
      iconName: item.icon,
      label: item.label,
    });
  }
}

function updateActiveNav(activeHash) {
  const sidebarLinks = document.querySelectorAll('#sidebar-nav [data-route]');
  for (const link of sidebarLinks) {
    const isActive = link.dataset.route === activeHash;
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
    const iconWrap = link.querySelector('.tab-icon-wrap');
    if (iconWrap) {
      iconWrap.replaceChildren(createIcon(link.dataset.icon, { filled: isActive }));
    }
  }

  for (const entry of bottomTabRegistry.values()) {
    const isActive = entry.link.dataset.route === activeHash;
    if (isActive) {
      entry.link.setAttribute('aria-current', 'page');
    } else {
      entry.link.removeAttribute('aria-current');
    }
    const oldSvg = entry.iconWrap.querySelector('svg');
    const newSvg = createIcon(entry.iconName, { filled: isActive });
    if (oldSvg) {
      entry.iconWrap.replaceChild(newSvg, oldSvg);
    } else {
      entry.iconWrap.prepend(newSvg);
    }
  }
}

function setupActionButtons(ctxGetter) {
  const sidebarAddBtn = document.getElementById('sidebar-add-btn');
  const fabAddBtn = document.getElementById('fab-add-btn');
  const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');
  const mobileDrawerBtn = document.getElementById('mobile-drawer-btn');

  if (sidebarAddBtn) {
    sidebarAddBtn.prepend(createIcon('plus'));
  }
  if (fabAddBtn) {
    fabAddBtn.replaceChildren(createIcon('plus'));
  }
  if (sidebarLogoutBtn) {
    sidebarLogoutBtn.prepend(createIcon('logout'));
  }

  setOverlayStateListener((isOpen) => {
    if (fabAddBtn) {
      fabAddBtn.hidden = isOpen;
    }
  });

  const handleAddClick = (event) => {
    openTaskForm({ triggerEl: event.currentTarget });
  };

  sidebarAddBtn?.addEventListener('click', handleAddClick);
  fabAddBtn?.addEventListener('click', handleAddClick);

  sidebarLogoutBtn?.addEventListener('click', async () => {
    try {
      await logout();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  });

  mobileDrawerBtn?.addEventListener('click', () => {
    const { profile, session } = ctxGetter();
    const wrap = document.createElement('div');

    const profileBlock = document.createElement('div');
    profileBlock.className = 'drawer-profile';

    const nameEl = document.createElement('strong');
    nameEl.className = 'user-name';
    nameEl.textContent = profile?.display_name || 'Pengguna';

    const emailEl = document.createElement('span');
    emailEl.className = 'user-sub';
    emailEl.textContent = session?.user?.email || '';

    profileBlock.append(nameEl, emailEl);

    const navList = document.createElement('nav');
    navList.className = 'drawer-nav';
    navList.setAttribute('aria-label', 'Menu akun');

    let drawerHandle = null;

    for (const item of DRAWER_ITEMS) {
      const link = document.createElement('a');
      link.href = item.hash;
      link.className = 'drawer-link';

      const left = document.createElement('span');
      left.className = 'drawer-link-left';
      left.appendChild(createIcon(item.icon));

      const text = document.createElement('span');
      text.textContent = item.label;
      left.appendChild(text);

      link.appendChild(left);

      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = item.badge;
        link.appendChild(badge);
      }

      link.addEventListener('click', () => {
        drawerHandle?.close();
      });

      navList.appendChild(link);
    }

    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'sidebar-logout-btn';

    const logoutLabel = document.createElement('span');
    logoutLabel.textContent = 'Keluar';
    logoutBtn.append(createIcon('logout'), logoutLabel);

    logoutBtn.addEventListener('click', async () => {
      drawerHandle?.close();
      try {
        await logout();
      } catch (err) {
        showToast(getErrorMessage(err), 'error');
      }
    });

    navList.appendChild(logoutBtn);
    wrap.append(profileBlock, navList);

    drawerHandle = openDrawer({
      title: 'Akun RITME',
      content: wrap,
      triggerEl: mobileDrawerBtn,
    });
  });
}

function renderUserSummary(profile, session) {
  const nameEl = document.getElementById('sidebar-user-name');
  const emailEl = document.getElementById('sidebar-user-email');
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const mobileAvatar = document.getElementById('mobile-avatar');

  const displayName = profile?.display_name || 'Pengguna';
  const email = session?.user?.email || '';
  const initial = displayName.charAt(0).toUpperCase() || 'R';

  if (nameEl) nameEl.textContent = displayName;
  if (emailEl) emailEl.textContent = email;
  if (sidebarAvatar) sidebarAvatar.textContent = initial;
  if (mobileAvatar) mobileAvatar.textContent = initial;
}

async function init() {
  const session = await requireAuth();
  if (!session) return;

  buildNavLinks();

  const contentEl = document.getElementById('app-content');
  const pageTitleEl = document.getElementById('page-title');

  let profile;
  try {
    profile = await getProfile();
  } catch (err) {
    contentEl.replaceChildren(
      createErrorState({
        title: 'Gagal memuat profil',
        message: getErrorMessage(err),
        onRetry: () => window.location.reload(),
      })
    );
    return;
  }

  renderUserSummary(profile, session);

  const ctx = {
    session,
    profile,
    logout,
    showToast,
    setBadge,
    setProfile(updatedProfile) {
      ctx.profile = updatedProfile;
      renderUserSummary(updatedProfile, session);
    },
    onTimezoneChanged() {
      checkDayChanged();
      refreshTodayBadge();
    },
  };

  setupActionButtons(() => ctx);

  let badgeTimer = null;
  let badgeController = null;

  async function refreshTodayBadge() {
    if (badgeController) {
      badgeController.abort();
    }
    const controller = new AbortController();
    badgeController = controller;

    try {
      const today = todayInTimezone(ctx.profile?.timezone || 'Asia/Jakarta');
      const stats = await getStats(today, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const attentionCount = (Number(stats?.overdue) || 0) + (Number(stats?.due_today) || 0);
      setBadge('today', attentionCount);
    } catch {
      // Silent failure for background badge; retries on next tasks:changed or day:changed
    }
  }

  function scheduleBadgeRefresh() {
    if (badgeTimer) clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => {
      refreshTodayBadge();
    }, 150);
  }

  subscribe('tasks:changed', scheduleBadgeRefresh);
  subscribe('day:changed', refreshTodayBadge);

  let lastKnownToday = todayInTimezone(ctx.profile?.timezone || 'Asia/Jakarta');
  function checkDayChanged() {
    const currentToday = todayInTimezone(ctx.profile?.timezone || 'Asia/Jakarta');
    if (currentToday !== lastKnownToday) {
      lastKnownToday = currentToday;
      emit('day:changed', { today: currentToday });
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkDayChanged();
    }
  });
  setInterval(checkDayChanged, 60 * 1000);

  refreshTodayBadge();

  const router = createRouter({
    container: contentEl,
    pageTitleEl,
    getContext: () => ctx,
    onNavigate: updateActiveNav,
  });

  router.start();
}

init();
