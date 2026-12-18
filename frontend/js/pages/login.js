import { getSupabaseClient } from '../auth/supabaseClient.js';
import { redirectIfAuthenticated } from '../auth/session.js';
import { clearAlert, setButtonLoading, showAlert } from '../utils/dom.js';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const submitBtn = document.getElementById('submit-btn');
const googleBtn = document.getElementById('google-btn');
const alertBox = document.getElementById('alert');

async function init() {
  try {
    const redirected = await redirectIfAuthenticated();
    if (redirected) return;
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Gagal memeriksa sesi.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert(alertBox);

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAlert(alertBox, 'error', 'Email dan kata sandi wajib diisi.');
    return;
  }

  setButtonLoading(submitBtn, true, 'Memproses...', 'Masuk');
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      showAlert(alertBox, 'error', 'Email atau kata sandi tidak valid.');
      return;
    }

    window.location.replace('/index.html');
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Terjadi kesalahan saat masuk.');
  } finally {
    setButtonLoading(submitBtn, false, 'Memproses...', 'Masuk');
  }
});

googleBtn.addEventListener('click', async () => {
  clearAlert(alertBox);
  setButtonLoading(googleBtn, true, 'Mengalihkan ke Google...', 'Masuk dengan Google');

  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/index.html`,
      },
    });

    if (error) {
      showAlert(alertBox, 'error', 'Gagal memulai login dengan Google.');
      setButtonLoading(googleBtn, false, 'Mengalihkan ke Google...', 'Masuk dengan Google');
    }
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Gagal terhubung ke layanan autentikasi.');
    setButtonLoading(googleBtn, false, 'Mengalihkan ke Google...', 'Masuk dengan Google');
  }
});

init();
