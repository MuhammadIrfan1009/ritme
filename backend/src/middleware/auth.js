import { supabaseAnon, createUserSupabaseClient } from '../config/supabase.js';

function unauthorized(res, message = 'Unauthorized') {
  return res.status(401).json({
    success: false,
    error: {
      code: 'UNAUTHORIZED',
      message,
    },
  });
}

/**
 * Verify Bearer JWT via Supabase Auth and attach req.user + RLS-scoped req.supabase.
 */
export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized(res, 'Missing or invalid Authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return unauthorized(res, 'Access token is required');
  }

  try {
    const { data, error } = await supabaseAnon.auth.getUser(token);
    if (error || !data?.user) {
      return unauthorized(res, 'Invalid or expired access token');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email ?? null,
    };
    req.supabase = createUserSupabaseClient(token);

    return next();
  } catch {
    return unauthorized(res, 'Failed to verify access token');
  }
}
