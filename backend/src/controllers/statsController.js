import { statsQuerySchema } from '../schemas/statsSchema.js';
import { getTaskStats } from '../services/statsService.js';

function createValidationError(zodError) {
  const details = zodError.issues.map((issue) => ({
    field: issue.path.join('.') || 'query',
    message: issue.message,
  }));

  const err = new Error(details.map((d) => `${d.field}: ${d.message}`).join('; '));
  err.statusCode = 400;
  err.code = 'VALIDATION_ERROR';
  err.details = details;
  return err;
}

export async function handleGetStats(req, res, next) {
  try {
    const parsedQuery = statsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return next(createValidationError(parsedQuery.error));
    }

    const stats = await getTaskStats(req.supabase, parsedQuery.data.date);
    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (err) {
    return next(err);
  }
}
