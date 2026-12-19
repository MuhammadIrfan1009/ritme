import * as statsApi from '../api/stats.js';
import * as tasksApi from '../api/tasks.js';
import { icon } from '../components/icons.js';
import { openTaskForm } from '../components/taskForm.js';
import { showToast } from '../components/toast.js';
import {
  formatTanggalPanjang,
  hourInTimezone,
  todayInTimezone,
} from '../utils/date.js';
import { emit, subscribe } from '../utils/events.js';
import { performStatusChange } from '../utils/taskActions.js';
import {
  buildTaskListQuery,
  getCategoryLabel,
  PRIORITY_SHORT_LABELS,
} from '../utils/taskPresenter.js';
import { validateTaskInput } from '../utils/taskValidation.js';
import {
  computeProgressSummary,
  computeSummaryCounts,
  formatGreeting,
  formatUpcomingDateParts,
  getFocusTasks,
  getLatestInProgressTask,
  getOverdueDays,
  getUpcomingTasks,
  normalizeCategory,
} from './dashboardModel.js';

const FETCH_LIMIT = 50;

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

function createStaticSkeleton(heightClass = 'dash-skel-md') {
  const box = document.createElement('div');
  box.className = `dash-skel ${heightClass}`;
  box.setAttribute('aria-hidden', 'true');
  return box;
}

function createSectionError(onRetry) {
  const box = document.createElement('div');
  box.className = 'dash-error-box';
  box.setAttribute('role', 'alert');

  const msg = document.createElement('span');
  msg.className = 'dash-error-text';
  msg.textContent = 'Gagal memuat. Coba lagi.';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-secondary dash-retry-btn';
  btn.textContent = 'Coba lagi';
  btn.addEventListener('click', onRetry);

  box.append(msg, btn);
  return box;
}

export async function render(container, ctx) {
  destroy();

  const tz = ctx?.profile?.timezone || 'Asia/Jakarta';
  let today = todayInTimezone(tz);

  const state = {
    stats: null,
    statsLoading: true,
    statsError: null,
    incompleteTasks: [],
    incompleteTotal: 0,
    incompleteLoading: true,
    incompleteError: null,
    completedTasks: [],
    completedTotal: 0,
    completedLoading: true,
    completedError: null,
    quickSubmitting: false,
  };

  let statsController = null;
  let incompleteController = null;
  let completedController = null;
  let reloadTimer = null;
  let statsSeq = 0;
  let incompleteSeq = 0;
  let completedSeq = 0;

  function abortAll() {
    statsController?.abort();
    statsController = null;
    incompleteController?.abort();
    incompleteController = null;
    completedController?.abort();
    completedController = null;
  }

  function onCtxAbort() {
    abortAll();
  }
  ctx.signal?.addEventListener('abort', onCtxAbort);

  function scheduleReload() {
    if (reloadTimer) clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (ctx.isCurrent()) {
        loadAll();
      }
    }, 150);
  }

  const unsubTasks = subscribe('tasks:changed', () => {
    if (!ctx.isCurrent()) return;
    scheduleReload();
  });

  const unsubDay = subscribe('day:changed', (detail) => {
    if (!ctx.isCurrent()) return;
    today = detail?.today || todayInTimezone(tz);
    updateHeroHeader();
    scheduleReload();
  });

  pageCleanup = () => {
    abortAll();
    if (reloadTimer) {
      clearTimeout(reloadTimer);
      reloadTimer = null;
    }
    ctx.signal?.removeEventListener('abort', onCtxAbort);
    unsubTasks();
    unsubDay();
  };

  const root = document.createElement('div');
  root.className = 'dash-root';

  // 1. HEADER
  const headerSection = document.createElement('section');
  headerSection.className = 'dash-header';
  headerSection.setAttribute('aria-label', 'Sambutan dan aksi cepat');

  const headerLeft = document.createElement('div');
  headerLeft.className = 'dash-header-left';

  const dateEl = document.createElement('p');
  dateEl.className = 'dash-date-label';

  const greetingEl = document.createElement('h1');
  greetingEl.className = 'dash-greeting-title';

  headerLeft.append(dateEl, greetingEl);

  const headerAddBtn = document.createElement('button');
  headerAddBtn.type = 'button';
  headerAddBtn.className = 'btn btn-primary btn-lg dash-header-add';
  headerAddBtn.append(icon('plus', { size: 18 }));
  const headerAddLabel = document.createElement('span');
  headerAddLabel.textContent = 'Tambah tugas';
  headerAddBtn.appendChild(headerAddLabel);
  headerAddBtn.addEventListener('click', () => {
    openTaskForm({ triggerEl: headerAddBtn });
  });

  headerSection.append(headerLeft, headerAddBtn);

  function updateHeroHeader() {
    dateEl.textContent = formatTanggalPanjang(today);
    greetingEl.textContent = formatGreeting(hourInTimezone(tz), ctx.profile?.display_name);
  }
  updateHeroHeader();

  // 2. QUICK ADD
  const quickForm = document.createElement('form');
  quickForm.className = 'dash-quick-add';
  quickForm.noValidate = true;

  const quickIconWrap = document.createElement('span');
  quickIconWrap.className = 'dash-quick-icon';
  quickIconWrap.appendChild(icon('plus', { size: 20 }));

  const quickInput = document.createElement('input');
  quickInput.type = 'text';
  quickInput.className = 'dash-quick-input';
  quickInput.placeholder = 'Tambah tugas cepat, lalu tekan Enter';
  quickInput.maxLength = 150;
  quickInput.setAttribute('aria-label', 'Tambah tugas cepat');

  const quickControls = document.createElement('div');
  quickControls.className = 'dash-quick-controls';

  const quickPrioSelect = document.createElement('select');
  quickPrioSelect.className = 'btn btn-secondary dash-quick-chip';
  quickPrioSelect.setAttribute('aria-label', 'Prioritas tugas cepat');
  for (const [val, label] of [
    ['low', 'Rendah'],
    ['medium', 'Sedang'],
    ['high', 'Tinggi'],
  ]) {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = `Prioritas: ${label}`;
    quickPrioSelect.appendChild(o);
  }
  quickPrioSelect.value = 'medium';

  const quickDateInput = document.createElement('input');
  quickDateInput.type = 'date';
  quickDateInput.className = 'btn btn-secondary dash-quick-chip';
  quickDateInput.setAttribute('aria-label', 'Tanggal tenggat tugas cepat');

  const quickSubmitBtn = document.createElement('button');
  quickSubmitBtn.type = 'submit';
  quickSubmitBtn.className = 'btn btn-primary dash-quick-submit';
  quickSubmitBtn.textContent = 'Tambah';

  quickControls.append(quickPrioSelect, quickDateInput, quickSubmitBtn);
  quickForm.append(quickIconWrap, quickInput, quickControls);

  // 3. SUMMARY TILES
  const tilesSection = document.createElement('section');
  tilesSection.className = 'dash-tiles';
  tilesSection.setAttribute('aria-label', 'Ringkasan kategori tugas');

  // 4. TWO-COLUMN ROW (FOCUS + PROGRESS)
  const twoColRow = document.createElement('div');
  twoColRow.className = 'dash-two-col';

  const focusSection = document.createElement('section');
  focusSection.className = 'dash-focus-col';
  focusSection.setAttribute('aria-labelledby', 'dash-focus-heading');

  const progressSection = document.createElement('section');
  progressSection.className = 'dash-progress-col';
  progressSection.setAttribute('aria-labelledby', 'dash-progress-heading');

  twoColRow.append(focusSection, progressSection);

  // 5. UPCOMING SHELF
  const upcomingSection = document.createElement('section');
  upcomingSection.className = 'dash-upcoming-section';
  upcomingSection.setAttribute('aria-labelledby', 'dash-upcoming-heading');

  // 6. IN-PROGRESS BAR (BOTTOM, NON-STICKY)
  const inProgressSection = document.createElement('section');
  inProgressSection.className = 'dash-inprogress-section';
  inProgressSection.setAttribute('aria-label', 'Tugas sedang dikerjakan');

  root.append(
    headerSection,
    quickForm,
    tilesSection,
    twoColRow,
    upcomingSection,
    inProgressSection
  );
  container.appendChild(root);

  function renderTiles() {
    tilesSection.replaceChildren();

    const loading = state.statsLoading || state.incompleteLoading || state.completedLoading;
    const statsReady = !state.statsLoading && !state.statsError && state.stats;

    if (state.statsError && state.incompleteError) {
      tilesSection.appendChild(createSectionError(() => loadAll()));
      return;
    }

    const counts = statsReady
      ? computeSummaryCounts({
          stats: state.stats,
          incompleteTasks: state.incompleteTasks,
          incompleteTotal: state.incompleteTotal,
          completedTasks: state.completedTasks,
          completedTotal: state.completedTotal,
          today,
          tz,
        })
      : null;

    const tileDefs = [
      {
        label: 'Hari Ini',
        href: '#/today',
        icon: 'sun',
        tone: 'accent',
        value: loading ? '–' : counts ? counts.todayCount : null,
      },
      {
        label: 'Mendatang',
        href: '#/upcoming',
        icon: 'cal',
        tone: 'accent',
        value: loading ? '–' : counts ? counts.upcomingCount : null,
      },
      {
        label: 'Terlambat',
        href: '#/tasks?overdue=1',
        icon: 'clock',
        tone: 'danger',
        value: loading ? '–' : counts ? counts.overdueCount : null,
        dangerNumber: counts ? counts.overdueCount > 0 : false,
      },
      {
        label: 'Prioritas Tinggi',
        href: '#/tasks?priority=high&status=pending,in_progress',
        icon: 'flag',
        tone: 'danger',
        value: loading ? '–' : counts ? counts.highPriorityCount : null,
      },
      {
        label: 'Sedang Dikerjakan',
        href: '#/tasks?status=in_progress',
        icon: 'play',
        tone: 'accent',
        value: loading ? '–' : counts ? counts.inProgressCount : null,
      },
      {
        label: 'Selesai Minggu Ini',
        href: '#/completed',
        icon: 'check',
        tone: 'success',
        value: loading ? '–' : counts ? counts.completedThisWeekCount : null,
      },
    ];

    for (const tile of tileDefs) {
      if (tile.value === null) continue;

      const link = document.createElement('a');
      link.href = tile.href;
      link.className = 'dash-tile';

      const iconBox = document.createElement('span');
      iconBox.className = `dash-tile-icon dash-tile-icon-${tile.tone}`;
      iconBox.appendChild(icon(tile.icon, { size: 24, strokeWidth: 1.9 }));

      const labelEl = document.createElement('span');
      labelEl.className = 'dash-tile-label';
      labelEl.textContent = tile.label;

      const valueEl = document.createElement('span');
      valueEl.className = tile.dangerNumber ? 'dash-tile-value dash-tile-value-danger' : 'dash-tile-value';
      valueEl.textContent = String(tile.value);

      link.append(iconBox, labelEl, valueEl);
      tilesSection.appendChild(link);
    }
  }

  function renderFocus() {
    focusSection.replaceChildren();

    const header = document.createElement('div');
    header.className = 'dash-sec-header';

    const titleWrap = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.id = 'dash-focus-heading';
    h2.className = 'dash-sec-title';
    h2.textContent = 'Fokus hari ini';
    titleWrap.appendChild(h2);

    if (state.incompleteLoading) {
      header.appendChild(titleWrap);
      focusSection.append(header, createStaticSkeleton('dash-skel-focus'));
      return;
    }

    if (state.incompleteError) {
      header.appendChild(titleWrap);
      focusSection.append(header, createSectionError(() => loadIncomplete()));
      return;
    }

    const focus = getFocusTasks(state.incompleteTasks, today, 5);
    const subParts = [];
    if (focus.overdueCount > 0) subParts.push(`${focus.overdueCount} terlambat`);
    if (focus.dueTodayCount > 0) subParts.push(`${focus.dueTodayCount} jatuh tempo hari ini`);

    if (subParts.length > 0) {
      const sub = document.createElement('p');
      sub.className = 'dash-sec-sub';
      sub.textContent = subParts.join(' · ');
      titleWrap.appendChild(sub);
    }

    header.appendChild(titleWrap);
    focusSection.appendChild(header);

    const card = document.createElement('div');
    card.className = 'dash-focus-card';

    if (focus.items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dash-focus-empty';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'dash-empty-icon-box';
      iconWrap.appendChild(icon('check', { size: 28, strokeWidth: 1.9 }));

      const emptyTitle = document.createElement('p');
      emptyTitle.className = 'dash-empty-title';
      emptyTitle.textContent = 'Tidak ada tugas untuk hari ini';

      const emptySub = document.createElement('p');
      emptySub.className = 'dash-empty-sub';
      emptySub.textContent = 'Nikmati harimu, atau rencanakan yang berikutnya.';

      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'btn btn-primary';
      emptyBtn.textContent = 'Tambah tugas';
      emptyBtn.addEventListener('click', () => openTaskForm({ triggerEl: emptyBtn }));

      empty.append(iconWrap, emptyTitle, emptySub, emptyBtn);
      card.appendChild(empty);
      focusSection.appendChild(card);
      return;
    }

    for (const task of focus.items) {
      const row = document.createElement('div');
      row.className =
        task.status === 'in_progress' ? 'dash-focus-row dash-focus-row-active' : 'dash-focus-row';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'dash-focus-check';
      checkBtn.setAttribute('aria-label', `Tandai selesai: ${task.title}`);
      const circle = document.createElement('span');
      circle.className = 'dash-focus-circle';
      checkBtn.appendChild(circle);
      checkBtn.addEventListener('click', () => {
        performStatusChange({
          task,
          nextStatus: 'completed',
          ctx,
          source: 'dashboard-focus',
          showUndo: true,
          applyOptimistic: () => {
            state.incompleteTasks = state.incompleteTasks.filter((t) => t.id !== task.id);
            renderAll();
          },
          rollbackOptimistic: (prevTask) => {
            state.incompleteTasks = [prevTask, ...state.incompleteTasks];
            renderAll();
          },
        });
      });

      const center = document.createElement('div');
      center.className = 'dash-focus-center';

      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'dash-focus-title';
      titleBtn.textContent = task.title;
      titleBtn.addEventListener('click', () => openTaskForm({ task, triggerEl: titleBtn }));

      const meta = document.createElement('div');
      meta.className = 'dash-focus-meta';

      const catKey = normalizeCategory(task.category);
      const catBadge = document.createElement('span');
      catBadge.className = `task-chip task-chip-cat-${catKey}`;
      catBadge.textContent = getCategoryLabel(catKey);
      meta.appendChild(catBadge);

      const overdueDays = getOverdueDays(task.due_date, today);
      const dueSpan = document.createElement('span');
      if (overdueDays > 0) {
        dueSpan.className = 'dash-meta-overdue';
        dueSpan.textContent = `Terlambat ${overdueDays} hari`;
      } else {
        dueSpan.className = 'dash-meta-today';
        dueSpan.textContent = 'Hari ini';
      }
      meta.appendChild(dueSpan);

      if (task.status === 'in_progress') {
        const progBadge = document.createElement('span');
        progBadge.className = 'task-chip task-chip-accent';
        progBadge.textContent = 'Sedang dikerjakan';
        meta.appendChild(progBadge);
      }

      if (Number(task.subtasks_total) > 0) {
        const subText = document.createElement('span');
        subText.className = 'dash-meta-subtasks';
        subText.textContent = `${task.subtasks_done ?? 0} dari ${task.subtasks_total} subtugas`;
        meta.appendChild(subText);
      }

      center.append(titleBtn, meta);

      const prioKey = task.priority || 'medium';
      const prioEl = document.createElement('span');
      prioEl.className = `task-priority task-priority-${prioKey} dash-focus-prio`;
      prioEl.appendChild(icon('flag', { size: 15 }));
      const prioTxt = document.createElement('span');
      prioTxt.textContent = PRIORITY_SHORT_LABELS[prioKey] || prioKey;
      prioEl.appendChild(prioTxt);

      row.append(checkBtn, center, prioEl);
      card.appendChild(row);
    }

    if (focus.totalCount > 5) {
      const seeAll = document.createElement('a');
      seeAll.href = '#/today';
      seeAll.className = 'dash-focus-see-all';
      seeAll.textContent = `Lihat semua (${focus.totalCount})`;
      card.appendChild(seeAll);
    }

    focusSection.appendChild(card);
  }

  function renderProgress() {
    progressSection.replaceChildren();

    const header = document.createElement('div');
    header.className = 'dash-sec-header';
    const h2 = document.createElement('h2');
    h2.id = 'dash-progress-heading';
    h2.className = 'dash-sec-title';
    h2.textContent = 'Progres';
    header.appendChild(h2);
    progressSection.appendChild(header);

    if (state.statsLoading) {
      progressSection.appendChild(createStaticSkeleton('dash-skel-progress'));
      return;
    }

    if (state.statsError) {
      progressSection.appendChild(createSectionError(() => loadStats()));
      return;
    }

    const card = document.createElement('div');
    card.className = 'dash-progress-card';

    const summary = computeProgressSummary(
      state.stats,
      state.incompleteTasks,
      state.incompleteTotal
    );

    if (summary.total === 0) {
      const emptyTxt = document.createElement('p');
      emptyTxt.className = 'dash-progress-empty';
      emptyTxt.textContent = 'Belum ada tugas.';
      card.appendChild(emptyTxt);
      progressSection.appendChild(card);
      return;
    }

    const bigPct = document.createElement('div');
    bigPct.className = 'dash-progress-pct';
    bigPct.textContent = `${summary.percent}%`;

    const subTxt = document.createElement('p');
    subTxt.className = 'dash-progress-sub';
    subTxt.textContent = `${summary.completed} dari ${summary.total} tugas selesai`;

    const track = document.createElement('div');
    track.className = 'progress-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', 'Progres keseluruhan');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(summary.percent));

    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = `${summary.percent}%`;
    track.appendChild(fill);

    card.append(bigPct, subTxt, track);

    if (summary.categories) {
      const catList = document.createElement('div');
      catList.className = 'dash-progress-cats';

      for (const cat of summary.categories) {
        const catRow = document.createElement('div');
        catRow.className = 'dash-cat-prog-row';

        const top = document.createElement('div');
        top.className = 'dash-cat-prog-top';

        const lbl = document.createElement('span');
        lbl.className = 'dash-cat-prog-label';
        lbl.textContent = getCategoryLabel(cat.key);

        const val = document.createElement('span');
        val.className = 'dash-cat-prog-val';
        val.textContent = `${cat.done}/${cat.total}`;

        top.append(lbl, val);

        const catTrack = document.createElement('div');
        catTrack.className = 'progress-track progress-track-sm';
        const catFill = document.createElement('div');
        catFill.className = `progress-fill dash-cat-fill-${cat.key}`;
        catFill.style.width = `${cat.percent}%`;
        catTrack.appendChild(catFill);

        catRow.append(top, catTrack);
        catList.appendChild(catRow);
      }

      card.appendChild(catList);
    }

    progressSection.appendChild(card);
  }

  function renderUpcoming() {
    upcomingSection.replaceChildren();

    const header = document.createElement('div');
    header.className = 'dash-sec-header';

    const h2 = document.createElement('h2');
    h2.id = 'dash-upcoming-heading';
    h2.className = 'dash-sec-title';
    h2.textContent = 'Mendatang';

    const seeAll = document.createElement('a');
    seeAll.href = '#/upcoming';
    seeAll.className = 'dash-sec-link';
    seeAll.textContent = 'Lihat semua';

    header.append(h2, seeAll);
    upcomingSection.appendChild(header);

    if (state.incompleteLoading) {
      upcomingSection.appendChild(createStaticSkeleton('dash-skel-upcoming'));
      return;
    }

    if (state.incompleteError) {
      upcomingSection.appendChild(createSectionError(() => loadIncomplete()));
      return;
    }

    const upcoming = getUpcomingTasks(state.incompleteTasks, today, 4);
    if (upcoming.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'dash-upcoming-empty';
      empty.textContent = 'Belum ada tugas mendatang.';
      upcomingSection.appendChild(empty);
      return;
    }

    const shelf = document.createElement('div');
    shelf.className = 'dash-upcoming-shelf';

    for (const task of upcoming) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'dash-upcoming-card';
      card.addEventListener('click', () => openTaskForm({ task, triggerEl: card }));

      const catKey = normalizeCategory(task.category);
      const parts = formatUpcomingDateParts(task.due_date);

      const dateBlock = document.createElement('div');
      dateBlock.className = `dash-upcoming-date dash-upcoming-date-${catKey}`;

      const topLbl = document.createElement('span');
      topLbl.className = 'dash-upcoming-month';
      topLbl.textContent = parts.topLabel;

      const dayNum = document.createElement('span');
      dayNum.className = 'dash-upcoming-day';
      dayNum.textContent = parts.dayNumber;

      dateBlock.append(topLbl, dayNum);

      const titleEl = document.createElement('span');
      titleEl.className = 'dash-upcoming-title';
      titleEl.textContent = task.title;

      const metaEl = document.createElement('span');
      metaEl.className = 'dash-upcoming-meta';
      const prioLabel = PRIORITY_SHORT_LABELS[task.priority] || 'Sedang';
      metaEl.textContent = `${getCategoryLabel(catKey)} · ${prioLabel}`;

      card.append(dateBlock, titleEl, metaEl);
      shelf.appendChild(card);
    }

    upcomingSection.appendChild(shelf);
  }

  function renderInProgressBar() {
    inProgressSection.replaceChildren();

    if (state.incompleteLoading || state.incompleteError) return;

    const { task, extraCount } = getLatestInProgressTask(state.incompleteTasks);
    if (!task) return;

    const bar = document.createElement('div');
    bar.className = 'dash-inprogress-bar';

    const left = document.createElement('div');
    left.className = 'dash-inprogress-left';

    const iconBox = document.createElement('span');
    iconBox.className = 'dash-inprogress-icon';
    iconBox.appendChild(icon('play', { size: 22 }));

    const info = document.createElement('div');
    info.className = 'dash-inprogress-info';

    const labelRow = document.createElement('div');
    labelRow.className = 'dash-inprogress-label-row';

    const lbl = document.createElement('span');
    lbl.className = 'dash-inprogress-label';
    lbl.textContent = 'Sedang dikerjakan';
    labelRow.appendChild(lbl);

    if (extraCount > 0) {
      const moreLink = document.createElement('a');
      moreLink.href = '#/tasks?status=in_progress';
      moreLink.className = 'dash-inprogress-more';
      moreLink.textContent = `+${extraCount} lainnya`;
      labelRow.appendChild(moreLink);
    }

    const titleEl = document.createElement('button');
    titleEl.type = 'button';
    titleEl.className = 'dash-inprogress-title';
    titleEl.textContent = task.title;
    titleEl.addEventListener('click', () => openTaskForm({ task, triggerEl: titleEl }));

    info.append(labelRow, titleEl);
    left.append(iconBox, info);
    bar.appendChild(left);

    if (Number(task.subtasks_total) > 0) {
      const totalSub = Number(task.subtasks_total);
      const doneSub = Number(task.subtasks_done) || 0;
      const pct = Math.round((100 * doneSub) / totalSub);

      const mid = document.createElement('div');
      mid.className = 'dash-inprogress-sub';

      const subLbl = document.createElement('span');
      subLbl.className = 'dash-inprogress-sub-label';
      subLbl.textContent = `${doneSub}/${totalSub} subtugas`;

      const track = document.createElement('div');
      track.className = 'progress-track progress-track-sm';
      const fill = document.createElement('div');
      fill.className = 'progress-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      mid.append(subLbl, track);
      bar.appendChild(mid);
    }

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'btn btn-primary dash-inprogress-done';
    doneBtn.textContent = 'Tandai selesai';
    doneBtn.addEventListener('click', () => {
      performStatusChange({
        task,
        nextStatus: 'completed',
        ctx,
        source: 'dashboard-inprogress',
        showUndo: true,
        applyOptimistic: () => {
          state.incompleteTasks = state.incompleteTasks.filter((t) => t.id !== task.id);
          renderAll();
        },
        rollbackOptimistic: (prevTask) => {
          state.incompleteTasks = [prevTask, ...state.incompleteTasks];
          renderAll();
        },
      });
    });

    bar.appendChild(doneBtn);
    inProgressSection.appendChild(bar);
  }

  function renderAll() {
    renderTiles();
    renderFocus();
    renderProgress();
    renderUpcoming();
    renderInProgressBar();
  }

  async function loadStats() {
    statsController?.abort();
    const controller = new AbortController();
    statsController = controller;
    statsSeq += 1;
    const seq = statsSeq;

    state.statsLoading = true;
    state.statsError = null;
    renderTiles();
    renderProgress();

    try {
      const data = await statsApi.get(today, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== statsSeq || controller.signal.aborted) return;
      state.stats = data;
      state.statsError = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== statsSeq) return;
      state.statsError = err;
    } finally {
      if (ctx.isCurrent() && seq === statsSeq) {
        state.statsLoading = false;
        renderTiles();
        renderProgress();
      }
    }
  }

  async function loadIncomplete() {
    incompleteController?.abort();
    const controller = new AbortController();
    incompleteController = controller;
    incompleteSeq += 1;
    const seq = incompleteSeq;

    state.incompleteLoading = true;
    state.incompleteError = null;
    renderTiles();
    renderFocus();
    renderProgress();
    renderUpcoming();
    renderInProgressBar();

    const query = buildTaskListQuery(
      {
        status: ['pending', 'in_progress'],
        sort: 'due_date',
        order: 'asc',
      },
      1,
      FETCH_LIMIT
    );

    try {
      const result = await tasksApi.list(query, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== incompleteSeq || controller.signal.aborted) return;
      state.incompleteTasks = Array.isArray(result.data) ? result.data : [];
      state.incompleteTotal = result.meta?.total ?? state.incompleteTasks.length;
      state.incompleteError = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== incompleteSeq) return;
      state.incompleteError = err;
    } finally {
      if (ctx.isCurrent() && seq === incompleteSeq) {
        state.incompleteLoading = false;
        renderTiles();
        renderFocus();
        renderProgress();
        renderUpcoming();
        renderInProgressBar();
      }
    }
  }

  async function loadCompleted() {
    completedController?.abort();
    const controller = new AbortController();
    completedController = controller;
    completedSeq += 1;
    const seq = completedSeq;

    state.completedLoading = true;
    state.completedError = null;
    renderTiles();

    const query = buildTaskListQuery(
      {
        status: 'completed',
        sort: 'completed_at',
        order: 'desc',
      },
      1,
      FETCH_LIMIT
    );

    try {
      const result = await tasksApi.list(query, { signal: controller.signal });
      if (!ctx.isCurrent() || seq !== completedSeq || controller.signal.aborted) return;
      state.completedTasks = Array.isArray(result.data) ? result.data : [];
      state.completedTotal = result.meta?.total ?? state.completedTasks.length;
      state.completedError = null;
    } catch (err) {
      if (err?.name === 'AbortError' || !ctx.isCurrent() || seq !== completedSeq) return;
      state.completedError = err;
    } finally {
      if (ctx.isCurrent() && seq === completedSeq) {
        state.completedLoading = false;
        renderTiles();
      }
    }
  }

  function loadAll() {
    return Promise.allSettled([loadStats(), loadIncomplete(), loadCompleted()]);
  }

  quickForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.quickSubmitting) return;

    const validation = validateTaskInput({
      title: quickInput.value,
      description: null,
      category: 'lainnya',
      priority: quickPrioSelect.value,
      status: 'pending',
      due_date: quickDateInput.value || null,
    });

    if (!validation.valid) {
      showToast(validation.errors.title || validation.errors.due_date || 'Input tidak valid.', 'warning');
      quickInput.focus();
      return;
    }

    state.quickSubmitting = true;
    quickSubmitBtn.disabled = true;

    try {
      await tasksApi.create(validation.data);
      if (!ctx.isCurrent()) return;
      quickInput.value = '';
      quickDateInput.value = '';
      quickPrioSelect.value = 'medium';
      showToast('Tugas ditambahkan.', 'success');
      emit('tasks:changed', { source: 'dashboard-quick-add', action: 'create' });
    } catch (err) {
      if (!ctx.isCurrent()) return;
      showToast('Gagal menambahkan tugas.', 'error');
    } finally {
      state.quickSubmitting = false;
      quickSubmitBtn.disabled = false;
    }
  });

  await loadAll();
}
