const SUBTASK_COLUMNS =
  'id, task_id, user_id, title, is_done, position, created_at, updated_at';

const MAX_SUBTASKS_PER_TASK = 50;

function createHttpError(message, statusCode, code, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  if (details) err.details = details;
  return err;
}

export async function createSubtasks(supabase, userId, taskId, items) {
  // Verify task exists and is accessible under RLS
  const { data: task, error: taskError } = await supabase
    .from('tasks')
    .select('id')
    .eq('id', taskId)
    .maybeSingle();

  if (taskError) {
    throw createHttpError('Failed to verify task', 500, 'DATABASE_ERROR');
  }
  if (!task) {
    throw createHttpError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  // Check existing subtask count and max position
  const { data: existing, error: existingError } = await supabase
    .from('task_subtasks')
    .select('position')
    .eq('task_id', taskId)
    .order('position', { ascending: false });

  if (existingError) {
    throw createHttpError('Failed to check existing subtasks', 500, 'DATABASE_ERROR');
  }

  const currentCount = existing?.length ?? 0;
  if (currentCount + items.length > MAX_SUBTASKS_PER_TASK) {
    throw createHttpError(
      `Maximum ${MAX_SUBTASKS_PER_TASK} subtasks per task exceeded`,
      400,
      'VALIDATION_ERROR',
      [
        {
          field: 'subtasks',
          message: `Adding ${items.length} subtask(s) would exceed the limit of ${MAX_SUBTASKS_PER_TASK} subtasks per task (current: ${currentCount})`,
        },
      ]
    );
  }

  const startPosition = currentCount > 0 ? existing[0].position + 1 : 0;
  const rows = items.map((item, idx) => ({
    task_id: taskId,
    user_id: userId,
    title: item.title,
    position: startPosition + idx,
  }));

  const { data, error } = await supabase
    .from('task_subtasks')
    .insert(rows)
    .select(SUBTASK_COLUMNS)
    .order('position', { ascending: true });

  if (error) {
    throw createHttpError('Failed to create subtasks', 500, 'DATABASE_ERROR');
  }

  return data;
}

export async function updateSubtask(supabase, subtaskId, updates) {
  const { data, error } = await supabase
    .from('task_subtasks')
    .update(updates)
    .eq('id', subtaskId)
    .select(SUBTASK_COLUMNS)
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to update subtask', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Subtask not found', 404, 'SUBTASK_NOT_FOUND');
  }

  return data;
}

export async function deleteSubtask(supabase, subtaskId) {
  const { data, error } = await supabase
    .from('task_subtasks')
    .delete()
    .eq('id', subtaskId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to delete subtask', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Subtask not found', 404, 'SUBTASK_NOT_FOUND');
  }

  return { id: data.id };
}
