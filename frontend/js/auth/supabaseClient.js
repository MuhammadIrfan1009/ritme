import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm';

let clientPromise = null;

async function fetchPublicConfig() {
  let response;
  try {
    response = await fetch('/api/config', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Gagal terhubung ke server untuk memuat konfigurasi.');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Respons konfigurasi dari server tidak valid.');
  }

  if (!response.ok || !payload?.success || !payload?.data?.supabaseUrl || !payload?.data?.supabaseAnonKey) {
    throw new Error(payload?.error?.message || 'Gagal memuat konfigurasi autentikasi.');
  }

  return payload.data;
}

/**
 * Returns a singleton Supabase client initialized from GET /api/config.
 */
export function getSupabaseClient() {
  if (!clientPromise) {
    clientPromise = fetchPublicConfig().then(({ supabaseUrl, supabaseAnonKey }) =>
      createClient(supabaseUrl, supabaseAnonKey)
    );
  }
  return clientPromise;
}
