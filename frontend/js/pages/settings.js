import * as profileApi from '../api/profile.js';
import { createThemeToggle } from '../components/themeToggle.js';
import { showToast } from '../components/toast.js';
import { setButtonLoading } from '../utils/dom.js';
import { getErrorMessage, getValidationFieldErrors } from '../utils/errors.js';
import { validateDisplayName } from '../utils/profileValidation.js';

const DEFAULT_TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB — Asia/Jakarta' },
  { value: 'Asia/Makassar', label: 'WITA — Asia/Makassar' },
  { value: 'Asia/Jayapura', label: 'WIT — Asia/Jayapura' },
];

let pageCleanup = null;

export function destroy() {
  if (typeof pageCleanup === 'function') {
    pageCleanup();
    pageCleanup = null;
  }
}

export function render(container, ctx) {
  destroy();

  const controller = new AbortController();
  function onCtxAbort() {
    controller.abort();
  }
  ctx.signal?.addEventListener('abort', onCtxAbort);

  let themeToggleHandle = null;

  pageCleanup = () => {
    controller.abort();
    ctx.signal?.removeEventListener('abort', onCtxAbort);
    themeToggleHandle?.destroy();
    themeToggleHandle = null;
  };

  let initialName = ctx.profile?.display_name || '';
  let initialTz = ctx.profile?.timezone || 'Asia/Jakarta';

  const card = document.createElement('section');
  card.className = 'settings-card';
  card.setAttribute('aria-label', 'Pengaturan akun');

  const form = document.createElement('form');
  form.className = 'form';
  form.noValidate = true;

  const formErrorEl = document.createElement('div');
  formErrorEl.className = 'alert alert-error';
  formErrorEl.setAttribute('role', 'alert');
  formErrorEl.hidden = true;
  form.appendChild(formErrorEl);

  // Email (read-only)
  const emailField = document.createElement('div');
  emailField.className = 'field';
  const emailLabel = document.createElement('label');
  emailLabel.htmlFor = 'settings-email';
  emailLabel.textContent = 'Email';
  const emailInput = document.createElement('input');
  emailInput.id = 'settings-email';
  emailInput.type = 'email';
  emailInput.className = 'input';
  emailInput.readOnly = true;
  emailInput.disabled = true;
  emailInput.value = ctx.session?.user?.email || '';
  emailField.append(emailLabel, emailInput);

  // Display name
  const nameField = document.createElement('div');
  nameField.className = 'field';
  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = 'settings-display-name';
  nameLabel.textContent = 'Nama tampilan';
  const nameInput = document.createElement('input');
  nameInput.id = 'settings-display-name';
  nameInput.name = 'display_name';
  nameInput.type = 'text';
  nameInput.className = 'input';
  nameInput.maxLength = 80;
  nameInput.required = true;
  nameInput.value = initialName;
  const nameErrorEl = document.createElement('span');
  nameErrorEl.id = 'settings-display-name-error';
  nameErrorEl.className = 'field-error';
  nameErrorEl.hidden = true;
  nameField.append(nameLabel, nameInput, nameErrorEl);

  // Timezone select
  const tzField = document.createElement('div');
  tzField.className = 'field';
  const tzLabel = document.createElement('label');
  tzLabel.htmlFor = 'settings-timezone';
  tzLabel.textContent = 'Zona waktu';
  const tzSelect = document.createElement('select');
  tzSelect.id = 'settings-timezone';
  tzSelect.name = 'timezone';
  tzSelect.className = 'input';

  const hasInitialInDefaults = DEFAULT_TIMEZONES.some((t) => t.value === initialTz);
  const options = hasInitialInDefaults
    ? DEFAULT_TIMEZONES
    : [...DEFAULT_TIMEZONES, { value: initialTz, label: initialTz }];

  for (const opt of options) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    tzSelect.appendChild(o);
  }
  tzSelect.value = initialTz;

  const tzErrorEl = document.createElement('span');
  tzErrorEl.id = 'settings-timezone-error';
  tzErrorEl.className = 'field-error';
  tzErrorEl.hidden = true;
  tzField.append(tzLabel, tzSelect, tzErrorEl);

  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'btn btn-primary settings-save-btn';
  saveBtn.textContent = 'Simpan perubahan';
  saveBtn.disabled = true;

  form.append(emailField, nameField, tzField, saveBtn);
  card.appendChild(form);

  // Theme section
  const themeSection = document.createElement('section');
  themeSection.className = 'settings-card';
  themeSection.setAttribute('aria-label', 'Tampilan tema');

  const themeTitle = document.createElement('h2');
  themeTitle.className = 'state-title';
  themeTitle.textContent = 'Tema tampilan';

  const themeDesc = document.createElement('p');
  themeDesc.className = 'state-desc';
  themeDesc.textContent = 'Pilih tema terang, gelap, atau ikuti pengaturan perangkat.';

  themeToggleHandle = createThemeToggle();
  themeSection.append(themeTitle, themeDesc, themeToggleHandle.element);

  // Logout section
  const dangerSection = document.createElement('section');
  dangerSection.className = 'settings-card settings-logout-card';
  dangerSection.setAttribute('aria-label', 'Sesi akun');

  const logoutTitle = document.createElement('h2');
  logoutTitle.className = 'state-title';
  logoutTitle.textContent = 'Sesi akun';

  const logoutDesc = document.createElement('p');
  logoutDesc.className = 'state-desc';
  logoutDesc.textContent = 'Keluar dari sesi RITME pada perangkat ini.';

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.className = 'btn btn-danger settings-logout-btn';
  logoutBtn.textContent = 'Keluar';

  dangerSection.append(logoutTitle, logoutDesc, logoutBtn);
  container.append(card, themeSection, dangerSection);

  let saving = false;

  function getChangedPayload() {
    const payload = {};
    const trimmedName = nameInput.value.trim();
    if (trimmedName !== initialName) {
      payload.display_name = trimmedName;
    }
    if (tzSelect.value !== initialTz) {
      payload.timezone = tzSelect.value;
    }
    return payload;
  }

  function syncSaveButtonState() {
    if (saving) return;
    const changes = getChangedPayload();
    saveBtn.disabled = Object.keys(changes).length === 0;
  }

  function clearErrors() {
    formErrorEl.hidden = true;
    formErrorEl.textContent = '';
    nameInput.removeAttribute('aria-invalid');
    nameInput.removeAttribute('aria-describedby');
    nameErrorEl.hidden = true;
    nameErrorEl.textContent = '';
    tzSelect.removeAttribute('aria-invalid');
    tzSelect.removeAttribute('aria-describedby');
    tzErrorEl.hidden = true;
    tzErrorEl.textContent = '';
  }

  nameInput.addEventListener('input', syncSaveButtonState);
  tzSelect.addEventListener('change', syncSaveButtonState);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    clearErrors();

    const payload = getChangedPayload();
    if (Object.keys(payload).length === 0) return;

    if ('display_name' in payload) {
      const check = validateDisplayName(nameInput.value);
      if (!check.valid) {
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.setAttribute('aria-describedby', nameErrorEl.id);
        nameErrorEl.textContent = check.error;
        nameErrorEl.hidden = false;
        nameInput.focus();
        return;
      }
      payload.display_name = check.value;
    }

    saving = true;
    setButtonLoading(saveBtn, true, 'Menyimpan...', 'Simpan perubahan');

    try {
      const tzChanged = 'timezone' in payload;
      const updated = await profileApi.update(payload);
      if (!ctx.isCurrent() || controller.signal.aborted) return;

      initialName = updated.display_name || '';
      initialTz = updated.timezone || 'Asia/Jakarta';
      nameInput.value = initialName;
      tzSelect.value = initialTz;

      ctx.setProfile(updated);
      if (tzChanged && typeof ctx.onTimezoneChanged === 'function') {
        ctx.onTimezoneChanged();
      }

      showToast('Pengaturan disimpan.', 'success');
    } catch (err) {
      if (!ctx.isCurrent() || controller.signal.aborted) return;
      const fieldErrors = getValidationFieldErrors(err);
      if (fieldErrors.display_name) {
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.setAttribute('aria-describedby', nameErrorEl.id);
        nameErrorEl.textContent = fieldErrors.display_name;
        nameErrorEl.hidden = false;
        nameInput.focus();
      } else if (fieldErrors.timezone) {
        tzSelect.setAttribute('aria-invalid', 'true');
        tzSelect.setAttribute('aria-describedby', tzErrorEl.id);
        tzErrorEl.textContent = fieldErrors.timezone;
        tzErrorEl.hidden = false;
        tzSelect.focus();
      } else {
        formErrorEl.textContent = getErrorMessage(err);
        formErrorEl.hidden = false;
      }
    } finally {
      saving = false;
      if (ctx.isCurrent() && !controller.signal.aborted) {
        setButtonLoading(saveBtn, false, 'Menyimpan...', 'Simpan perubahan');
        syncSaveButtonState();
      }
    }
  });

  logoutBtn.addEventListener('click', async () => {
    setButtonLoading(logoutBtn, true, 'Keluar...', 'Keluar');
    try {
      await ctx.logout();
    } catch (err) {
      if (ctx.isCurrent()) {
        showToast(getErrorMessage(err), 'error');
        setButtonLoading(logoutBtn, false, 'Keluar...', 'Keluar');
      }
    }
  });
}
