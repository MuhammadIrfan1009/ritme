import { getSupabaseClient } from './supabaseClient.js';

export async function getCurrentSession() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return null;
  }
  return data?.session ?? null;
}

/**
 * Guard for protected pages. Redirects to /login.html when unauthenticated.
 */
export async function requireAuth() {
  const session = await getCurrentSession();
  if (!session) {
    window.location.replace('/login.html');
    return null;
  }
  return session;
}

/**
 * Guard for public auth pages. Redirects to /index.html when already logged in.
 */
export async function redirectIfAuthenticated() {
  const session = await getCurrentSession();
  if (session) {
    window.location.replace('/index.html');
    return true;
  }
  return false;
}

export async function logout() {
  const supabase = await getSupabaseClient();
  await supabase.auth.signOut();
  window.location.replace('/login.html');
}
