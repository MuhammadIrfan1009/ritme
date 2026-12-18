const PROFILE_COLUMNS =
  'id, display_name, avatar_url, timezone, ai_task_access, created_at, updated_at';

function createHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export async function getProfile(supabase, userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      throw createHttpError('Profile not found', 404, 'PROFILE_NOT_FOUND');
    }
    throw createHttpError('Failed to fetch profile', 500, 'DATABASE_ERROR');
  }

  return data;
}

export async function updateProfile(supabase, userId, updates) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      throw createHttpError('Profile not found', 404, 'PROFILE_NOT_FOUND');
    }
    throw createHttpError('Failed to update profile', 500, 'DATABASE_ERROR');
  }

  return data;
}
