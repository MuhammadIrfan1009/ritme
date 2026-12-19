/**
 * Global Express error-handling middleware.
 * Sends a consistent JSON error payload: { success: false, error: { code, message } }.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400
      ? err.statusCode
      : 500;

  const code =
    typeof err?.code === 'string' && err.code.trim().length > 0
      ? err.code
      : statusCode === 404
        ? 'NOT_FOUND'
        : 'INTERNAL_SERVER_ERROR';

  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  const errorPayload = {
    code,
    message,
  };

  if (Array.isArray(err?.details)) {
    errorPayload.details = err.details;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}
