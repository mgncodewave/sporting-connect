import { z } from 'zod';

/** Rules mirror supabase/config.jsonc (minimum_password_length, password_requirements). */
export const PASSWORD_MIN_LENGTH = 12;

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'password.tooShort')
  .max(128, 'password.tooLong')
  .regex(/[a-z]/, 'password.lower')
  .regex(/[A-Z]/, 'password.upper')
  .regex(/[0-9]/, 'password.digit');

const nameSchema = z.string().trim().min(1, 'name.required').max(100, 'name.tooLong');

export const signUpSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'password.required').max(128),
});

export const otpSchema = z.object({
  email: emailSchema,
  token: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'otp.format'),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type OtpInput = z.infer<typeof otpSchema>;
