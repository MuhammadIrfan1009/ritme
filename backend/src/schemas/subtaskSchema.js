import { z } from 'zod';

const subtaskTitleSchema = z
  .string({ required_error: 'title is required' })
  .trim()
  .min(1, 'title cannot be empty')
  .max(150, 'title must be at most 150 characters');

export const subtaskIdParamSchema = z
  .object({
    id: z.string().uuid('id must be a valid UUID'),
  })
  .strict();

export const createSubtasksSchema = z
  .object({
    subtasks: z
      .array(
        z
          .object({
            title: subtaskTitleSchema,
          })
          .strict(),
        { required_error: 'subtasks is required' }
      )
      .min(1, 'subtasks must contain at least 1 item')
      .max(20, 'subtasks batch cannot exceed 20 items'),
  })
  .strict();

export const updateSubtaskSchema = z
  .object({
    title: subtaskTitleSchema.optional(),
    is_done: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one of title or is_done must be provided',
  });
