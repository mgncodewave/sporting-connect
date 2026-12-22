import { z } from 'zod';

export const VISIBILITIES = ['private', 'network', 'public'] as const;
export const POST_TYPES = ['players', 'friendly', 'volunteers', 'equipment', 'other'] as const;
/** Mirrors the database check on network_posts.expires_on. */
export const POST_MAX_DAYS = 90;

const optText = (max: number, key: 'field.tooLong') =>
  z
    .string()
    .trim()
    .max(max, key)
    .transform((v) => v || null);

export const networkProfileSchema = z.object({
  visibility: z.enum(VISIBILITIES),
  description: optText(1000, 'field.tooLong'),
  city: z
    .string()
    .trim()
    .max(80, 'field.tooLong')
    .refine((v) => v === '' || v.length >= 2, 'network.cityInvalid')
    .transform((v) => v || null),
  show_email: z.boolean(),
  show_phone: z.boolean(),
});

export const connectionRequestSchema = z.object({ message: optText(500, 'field.tooLong') });

export const orgMessageSchema = z.object({
  body: z.string().trim().min(1, 'message.required').max(2000, 'field.tooLong'),
});

/** today: YYYY-MM-DD in the organization's time zone. */
export const networkPostSchema = (today: string) =>
  z.object({
    post_type: z.enum(POST_TYPES),
    title: z.string().trim().min(3, 'post.titleRequired').max(120, 'field.tooLong'),
    body: z.string().trim().min(3, 'post.bodyRequired').max(2000, 'field.tooLong'),
    expires_on: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid')
      .refine(
        (d) => d >= today && Date.parse(d) - Date.parse(today) <= POST_MAX_DAYS * 86_400_000,
        'post.expiryInvalid',
      ),
  });

export const reportSchema = z.object({
  reason: z.string().trim().min(3, 'report.reasonRequired').max(300, 'field.tooLong'),
});
