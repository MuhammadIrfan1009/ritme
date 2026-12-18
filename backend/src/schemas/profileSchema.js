import { z } from 'zod';

function isValidTimeZone(tz) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const updateProfileSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(1, 'display_name cannot be empty')
      .max(80, 'display_name must be at most 80 characters')
      .nullable()
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1, 'timezone cannot be empty')
      .max(64, 'timezone must be at most 64 characters')
      .refine(isValidTimeZone, 'timezone must be a valid IANA time zone')
      .optional(),
    ai_task_access: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });
