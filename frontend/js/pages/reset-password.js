import { getSupabaseClient } from '../auth/supabaseClient.js';
import { clearAlert, setButtonLoading, showAlert } from '../utils/dom.js';

const form = document.getElementById('reset-form');
const passwordInput = document.getElementById('new-password');
const confirmInput = document.getElementById('confirm-password');
const submitBtn = document.getElementById('submit-btn');
const alertBox = document.getElementById('alert');

let hasRecoverySession = false;

async function init() {
  try {
    const supabase = await getSupabaseClient();

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        hasRecoverySession = true;
        submitBtn.disabled = false;
        clearAlert(alertBox);
      }
    });

    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      hasRecoverySession = true;
      submitBtn.disabled = false;
    } else {
      submitBtn.disabled = true;
      showAlert(
        alertBox,
        'error',
        'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.'
      );
    }
  } catch (err) {
    submitBtn.disabled = true;
    showAlert(alertBox, 'error', err.message || 'Gagal memverifikasi tautan reset.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert(alertBox);

  if (!hasRecoverySession) {
    showAlert(alertBox, 'error', 'Sesi pemulihan tidak ditemukan. Silakan minta tautan reset baru.');
    return;
  }

  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;

  if (!password || !confirmPassword) {
    showAlert(alertBox, 'error', 'Semua kolom kata sandi wajib diisi.');
    return;
  }

  if (password.length < 6) {
    showAlert(alertBox, 'error', 'Kata sandi baru minimal 6 karakter.');
    return;
  }

  if (password !== confirmPassword) {
    showAlert(alertBox, 'error', 'Konfirmasi kata sandi tidak cocok.');
    return;
  }

  setButtonLoading(submitBtn, true, 'Menyimpan...', 'Simpan Kata Sandi');
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      showAlert(alertBox, 'error', error.message || 'Gagal memperbarui kata sandi.');
      return;
    }

    form.reset();
    showAlert(
      alertBox,
      'success',
      'Kata sandi berhasil diperbarui. Mengalihkan ke halaman masuk...'
    );
    await supabase.auth.signOut();
    setTimeout(() => {
      window.location.replace('/login.html');
    }, 1500);
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Terjadi kesalahan saat menyimpan kata sandi.');
  } finally {
    setButtonLoading(submitBtn, false, 'Menyimpan...', 'Simpan Kata Sandi');
  }
});

init();
