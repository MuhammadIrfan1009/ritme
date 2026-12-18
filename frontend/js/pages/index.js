import { apiRequest } from '../api/client.js';
import { logout, requireAuth } from '../auth/session.js';
import { setButtonLoading, showAlert } from '../utils/dom.js';

const userNameEl = document.getElementById('user-name');
const userEmailEl = document.getElementById('user-email');
const userTimezoneEl = document.getElementById('user-timezone');
const logoutBtn = document.getElementById('logout-btn');
const alertBox = document.getElementById('alert');

async function init() {
  try {
    const session = await requireAuth();
    if (!session) return;

    userEmailEl.textContent = session.user?.email
      ? `Email: ${session.user.email}`
      : '';

    const profile = await apiRequest('/api/profile');
    userNameEl.textContent = profile.display_name || 'Pengguna';
    userTimezoneEl.textContent = profile.timezone
      ? `Zona waktu: ${profile.timezone}`
      : '';
  } catch (err) {
    userNameEl.textContent = 'Pengguna';
    showAlert(alertBox, 'error', err.message || 'Gagal memuat profil pengguna.');
  }
}

logoutBtn.addEventListener('click', async () => {
  setButtonLoading(logoutBtn, true, 'Keluar...', 'Keluar');
  try {
    await logout();
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Gagal keluar dari sesi.');
    setButtonLoading(logoutBtn, false, 'Keluar...', 'Keluar');
  }
});

init();
