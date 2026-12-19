import { z } from 'zod';

export const TASK_CATEGORIES = ['akademik', 'pekerjaan', 'personal', 'lainnya'];
export const TASK_PRIORITIES = ['low', 'medium', 'high'];
export const TASK_STATUSES = ['pending', 'in_progress', 'completed'];
export const TASK_SORT_FIELDS = ['due_date', 'priority', 'created_at', 'completed_at'];
export const TASK_SORT_ORDERS = ['asc', 'desc'];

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

const calendarDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Must be a valid calendar date in YYYY-MM-DD format');

export const taskIdParamSchema = z
  .object({
    id: z.string().uuid('id must be a valid UUID'),
  })
  .strict();

const titleSchema = z
  .string({ required_error: 'title is required' })
  .trim()
  .min(1, 'title cannot be empty')
  .max(150, 'title must be at most 150 characters');

const descriptionSchema = z
  .string({ invalid_type_error: 'description must be a string or null' })
  .trim()
  .max(2000, 'description must be at most 2000 characters');

export const createTaskSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.nullable().optional(),
    category: z.enum(TASK_CATEGORIES).default('lainnya'),
    priority: z.enum(TASK_PRIORITIES).default('medium'),
    status: z.enum(TASK_STATUSES).default('pending'),
    due_date: calendarDateSchema.nullable().optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.nullable(),
    category: z.enum(TASK_CATEGORIES, {
      required_error: 'category is required',
    }),
    priority: z.enum(TASK_PRIORITIES, {
      required_error: 'priority is required',
    }),
    status: z.enum(TASK_STATUSES, {
      required_error: 'status is required',
    }),
    due_date: calendarDateSchema.nullable(),
  })
  .strict();

export const patchTaskStatusSchema = z
  .object({
    status: z.enum(TASK_STATUSES, {
      required_error: 'status is required',
      invalid_type_error: 'status must be pending, in_progress, or completed',
    }),
  })
  .strict();

export const listTasksQuerySchema = z
  .object({
    status: z
      .string()
      .trim()
      .min(1, 'status filter cannot be empty')
      .transform((val, ctx) => {
        const items = val.split(',').map((item) => item.trim());
        const validSet = new Set(TASK_STATUSES);
        for (const item of items) {
          if (!validSet.has(item)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Invalid status value: "${item}". Allowed: ${TASK_STATUSES.join(', ')}`,
            });
            return z.NEVER;
          }
        }
        return [...new Set(items)];
      })
      .optional(),
    category: z.enum(TASK_CATEGORIES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    q: z
      .string()
      .trim()
      .max(100, 'q must be at most 100 characters')
      .optional(),
    sort: z.enum(TASK_SORT_FIELDS).default('created_at'),
    order: z.enum(TASK_SORT_ORDERS).default('desc'),
    due_from: calendarDateSchema.optional(),
    due_to: calendarDateSchema.optional(),
    page: z.coerce
      .number()
      .int('page must be an integer')
      .min(1, 'page must be at least 1')
      .default(1),
    limit: z.coerce
      .number()
      .int('limit must be an integer')
      .min(1, 'limit must be between 1 and 50')
      .max(50, 'limit must be between 1 and 50')
      .default(20),
  })
  .strict()
  .refine(
    (data) => !(data.due_from && data.due_to && data.due_from > data.due_to),
    {
      message: 'due_from cannot be after due_to',
      path: ['due_from'],
    }
  );
