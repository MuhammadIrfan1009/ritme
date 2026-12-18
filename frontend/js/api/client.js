import { getSupabaseClient } from '../auth/supabaseClient.js';

function buildHeaders(customHeaders, token, hasBody) {
  const headers = new Headers(customHeaders || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (hasBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  return headers;
}

async function performFetch(path, options, token) {
  const hasBody = options?.body !== undefined && options?.body !== null;
  const headers = buildHeaders(options?.headers, token, hasBody);

  try {
    return await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    const netErr = new Error('Gagal terhubung ke server. Periksa koneksi internet Anda.');
    netErr.code = 'NETWORK_ERROR';
    throw netErr;
  }
}

/**
 * Fetch wrapper that attaches the Supabase Bearer token, handles 401 refresh/redirect,
 * and normalizes network & API errors in Indonesian.
 */
export async function apiRequest(path, options = {}) {
  const supabase = await getSupabaseClient();
  const { data: sessionData } = await supabase.auth.getSession();
  let accessToken = sessionData?.session?.access_token ?? null;

  let response = await performFetch(path, options, accessToken);

  if (response.status === 401) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    const newToken = refreshed?.session?.access_token ?? null;

    if (!refreshError && newToken) {
      accessToken = newToken;
      response = await performFetch(path, options, accessToken);
    }

    if (response.status === 401 || refreshError || !newToken) {
      await supabase.auth.signOut();
      window.location.replace('/login.html');
      const authErr = new Error('Sesi Anda telah berakhir. Silakan masuk kembali.');
      authErr.code = 'UNAUTHORIZED';
      throw authErr;
    }
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    const parseErr = new Error('Respons server tidak dapat dibaca.');
    parseErr.code = 'INVALID_RESPONSE';
    throw parseErr;
  }

  if (!response.ok || !payload?.success) {
    const apiErr = new Error(payload?.error?.message || 'Terjadi kesalahan pada server.');
    apiErr.code = payload?.error?.code || 'API_ERROR';
    apiErr.status = response.status;
    throw apiErr;
  }

  return payload.data;
}
