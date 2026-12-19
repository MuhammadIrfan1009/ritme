const TASK_COLUMNS =
  'id, user_id, title, description, category, priority, status, due_date, completed_at, created_at, updated_at';

const SUBTASK_COLUMNS =
  'id, task_id, title, is_done, position, created_at, updated_at';

const SORT_COLUMN_MAP = Object.freeze({
  due_date: 'due_date',
  priority: 'priority_rank',
  created_at: 'created_at',
  completed_at: 'completed_at',
});

function createHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

/**
 * Formats user search text for PostgREST .or(ilike) by:
 * 1. Escaping SQL LIKE wildcards (\, %, _) so user input is matched literally.
 * 2. Wrapping in double quotes and escaping only \ and " per PostgREST reserved-character rules.
 */
export function buildPostgrestIlikePattern(input) {
  const escapedSqlLike = input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const pattern = `%${escapedSqlLike}%`;
  const quoted = pattern.replace(/[\\"]/g, (ch) => `\\${ch}`);
  return `"${quoted}"`;
}

export async function listTasks(supabase, query) {
  const {
    status,
    category,
    priority,
    q,
    sort,
    order,
    due_from: dueFrom,
    due_to: dueTo,
    page,
    limit,
  } = query;

  let builder = supabase
    .from('tasks')
    .select(`${TASK_COLUMNS}, task_subtasks(id, is_done)`, { count: 'exact' });

  if (status && status.length > 0) {
    builder = builder.in('status', status);
  }
  if (category) {
    builder = builder.eq('category', category);
  }
  if (priority) {
    builder = builder.eq('priority', priority);
  }
  if (dueFrom) {
    builder = builder.gte('due_date', dueFrom);
  }
  if (dueTo) {
    builder = builder.lte('due_date', dueTo);
  }
  if (q && q.length > 0) {
    const pattern = buildPostgrestIlikePattern(q);
    builder = builder.or(`title.ilike.${pattern},description.ilike.${pattern}`);
  }

  const sortColumn = SORT_COLUMN_MAP[sort] || 'created_at';
  const orderOptions = { ascending: order === 'asc' };
  if (sort === 'due_date') {
    orderOptions.nullsFirst = false;
  }

  builder = builder.order(sortColumn, orderOptions);
  if (sortColumn !== 'created_at') {
    builder = builder.order('created_at', { ascending: false });
  }
  builder = builder.order('id', { ascending: true });

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  builder = builder.range(from, to);

  const { data, error, count } = await builder;

  if (error) {
    throw createHttpError('Failed to fetch tasks', 500, 'DATABASE_ERROR');
  }

  const total = count ?? 0;
  const tasks = (data ?? []).map(({ task_subtasks: subtasks = [], ...task }) => ({
    ...task,
    subtasks_total: subtasks.length,
    subtasks_done: subtasks.filter((subtask) => subtask.is_done).length,
  }));

  return {
    tasks,
    meta: {
      page,
      limit,
      total,
      total_pages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

export async function getTaskById(supabase, taskId) {
  const { data, error } = await supabase
    .from('tasks')
    .select(`${TASK_COLUMNS}, task_subtasks(${SUBTASK_COLUMNS})`)
    .eq('id', taskId)
    .order('position', { referencedTable: 'task_subtasks', ascending: true })
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to fetch task', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  const { task_subtasks: subtasks = [], ...task } = data;
  return {
    ...task,
    subtasks,
  };
}

export async function createTask(supabase, userId, payload) {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      title: payload.title,
      description: payload.description ?? null,
      category: payload.category,
      priority: payload.priority,
      status: payload.status,
      due_date: payload.due_date ?? null,
    })
    .select(TASK_COLUMNS)
    .single();

  if (error) {
    throw createHttpError('Failed to create task', 500, 'DATABASE_ERROR');
  }

  return data;
}

export async function updateTask(supabase, taskId, payload) {
  const { data, error } = await supabase
    .from('tasks')
    .update({
      title: payload.title,
      description: payload.description ?? null,
      category: payload.category,
      priority: payload.priority,
      status: payload.status,
      due_date: payload.due_date ?? null,
    })
    .eq('id', taskId)
    .select(TASK_COLUMNS)
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to update task', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  return data;
}

export async function updateTaskStatus(supabase, taskId, status) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', taskId)
    .select(TASK_COLUMNS)
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to update task status', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  return data;
}

export async function deleteTask(supabase, taskId) {
  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw createHttpError('Failed to delete task', 500, 'DATABASE_ERROR');
  }
  if (!data) {
    throw createHttpError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  return { id: data.id };
}
