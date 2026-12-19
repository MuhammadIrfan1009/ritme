import { z } from 'zod';

function isValidCalendarDate(val) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return false;
  }
  const [year, month, day] = val.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const statsQuerySchema = z
  .object({
    date: z
      .string({ required_error: 'date is required' })
      .trim()
      .refine(isValidCalendarDate, 'date must be a valid YYYY-MM-DD calendar date'),
  })
  .strict();
