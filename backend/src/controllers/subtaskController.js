import { taskIdParamSchema } from '../schemas/taskSchema.js';
import {
  createSubtasksSchema,
  subtaskIdParamSchema,
  updateSubtaskSchema,
} from '../schemas/subtaskSchema.js';
import {
  createSubtasks,
  deleteSubtask,
  updateSubtask,
} from '../services/subtaskService.js';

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

export async function handleCreateSubtasks(req, res, next) {
  try {
    const parsedParams = taskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const parsedBody = createSubtasksSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return next(createValidationError(parsedBody.error));
    }

    const created = await createSubtasks(
      req.supabase,
      req.user.id,
      parsedParams.data.id,
      parsedBody.data.subtasks
    );

    return res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handlePatchSubtask(req, res, next) {
  try {
    const parsedParams = subtaskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const parsedBody = updateSubtaskSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return next(createValidationError(parsedBody.error));
    }

    const updated = await updateSubtask(
      req.supabase,
      parsedParams.data.id,
      parsedBody.data
    );

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleDeleteSubtask(req, res, next) {
  try {
    const parsedParams = subtaskIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return next(createValidationError(parsedParams.error));
    }

    const deleted = await deleteSubtask(req.supabase, parsedParams.data.id);
    return res.status(200).json({
      success: true,
      data: deleted,
    });
  } catch (err) {
    return next(err);
  }
}
