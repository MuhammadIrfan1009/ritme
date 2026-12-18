import { getSupabaseClient } from '../auth/supabaseClient.js';
import { redirectIfAuthenticated } from '../auth/session.js';
import { clearAlert, setButtonLoading, showAlert } from '../utils/dom.js';

const form = document.getElementById('register-form');
const displayNameInput = document.getElementById('display-name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirm-password');
const submitBtn = document.getElementById('submit-btn');
const alertBox = document.getElementById('alert');

async function init() {
  try {
    await redirectIfAuthenticated();
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Gagal memeriksa sesi.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert(alertBox);

  const displayName = displayNameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!displayName || !email || !password || !confirmPassword) {
    showAlert(alertBox, 'error', 'Semua kolom wajib diisi.');
    return;
  }

  if (password.length < 6) {
    showAlert(alertBox, 'error', 'Kata sandi minimal 6 karakter.');
    return;
  }

  if (password !== confirmPassword) {
    showAlert(alertBox, 'error', 'Konfirmasi kata sandi tidak cocok.');
    return;
  }

  setButtonLoading(submitBtn, true, 'Mendaftarkan...', 'Daftar');
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: `${window.location.origin}/index.html`,
      },
    });

    if (error) {
      showAlert(alertBox, 'error', error.message || 'Pendaftaran gagal.');
      return;
    }

    if (data?.session) {
      window.location.replace('/index.html');
      return;
    }

    form.reset();
    showAlert(
      alertBox,
      'success',
      'Pendaftaran berhasil. Silakan periksa email Anda untuk verifikasi akun sebelum masuk.'
    );
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Terjadi kesalahan saat mendaftar.');
  } finally {
    setButtonLoading(submitBtn, false, 'Mendaftarkan...', 'Daftar');
  }
});

init();
