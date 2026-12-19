function createHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export async function getTaskStats(supabase, date) {
  const { data, error } = await supabase.rpc('get_task_stats', {
    p_today: date,
  });

  if (error) {
    throw createHttpError('Failed to fetch task statistics', 500, 'DATABASE_ERROR');
  }

  return data;
}
