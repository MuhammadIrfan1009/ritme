import {
  createTaskSchema,
  listTasksQuerySchema,
  patchTaskStatusSchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../schemas/taskSchema.js';
import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask,
  updateTaskStatus,
} from '../services/taskService.js';

function createValidationError(zodError) {
  const details = zodError.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));

  const err = new Error(details.map((d) => `${d.field}: ${d.message}`).join('; '));
  err.statusCode = 400;
  err.code = 'VALIDATION_ERROR';
  err.details = details;
  return err;
}

export async function handleListTasks(req, res, next) {
  try {
    const parsedQuery = listTasksQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return next(createValidationError(parsedQuery.error));
    }

    const result = await listTasks(req.supabase, parsedQuery.data);
    return res.status(200).json({
      success: true,
      data: result.tasks,
      meta: result.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleGetTask(req, res, next) {
  try {
    const parsedParams = taskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const task = await getTaskById(req.supabase, parsedParams.data.id);
    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateTask(req, res, next) {
  try {
    const parsedBody = createTaskSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return next(createValidationError(parsedBody.error));
    }

    const task = await createTask(req.supabase, req.user.id, parsedBody.data);
    return res.status(201).json({
      success: true,
      data: task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateTask(req, res, next) {
  try {
    const parsedParams = taskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const parsedBody = updateTaskSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return next(createValidationError(parsedBody.error));
    }

    const task = await updateTask(req.supabase, parsedParams.data.id, parsedBody.data);
    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handlePatchTaskStatus(req, res, next) {
  try {
    const parsedParams = taskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const parsedBody = patchTaskStatusSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return next(createValidationError(parsedBody.error));
    }

    const task = await updateTaskStatus(
      req.supabase,
      parsedParams.data.id,
      parsedBody.data.status
    );
    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleDeleteTask(req, res, next) {
  try {
    const parsedParams = taskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const deleted = await deleteTask(req.supabase, parsedParams.data.id);
    return res.status(200).json({
      success: true,
      data: deleted,
    });
  } catch (err) {
    return next(err);
  }
}
