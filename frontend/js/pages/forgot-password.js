import { getSupabaseClient } from '../auth/supabaseClient.js';
import { redirectIfAuthenticated } from '../auth/session.js';
import { clearAlert, setButtonLoading, showAlert } from '../utils/dom.js';

const form = document.getElementById('forgot-form');
const emailInput = document.getElementById('email');
const submitBtn = document.getElementById('submit-btn');
const alertBox = document.getElementById('alert');

const NEUTRAL_SUCCESS_MESSAGE =
  'Jika email tersebut terdaftar, kami telah mengirimkan tautan untuk mengatur ulang kata sandi Anda.';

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

  const email = emailInput.value.trim();
  if (!email) {
    showAlert(alertBox, 'error', 'Alamat email wajib diisi.');
    return;
  }

  setButtonLoading(submitBtn, true, 'Mengirim...', 'Kirim Tautan Reset');
  try {
    const supabase = await getSupabaseClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password.html`,
    });

    form.reset();
    showAlert(alertBox, 'info', NEUTRAL_SUCCESS_MESSAGE);
  } catch (err) {
    showAlert(alertBox, 'error', err.message || 'Gagal memproses permintaan.');
  } finally {
    setButtonLoading(submitBtn, false, 'Mengirim...', 'Kirim Tautan Reset');
  }
});

init();
