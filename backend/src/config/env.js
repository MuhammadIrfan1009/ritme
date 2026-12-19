import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from current working directory (e.g., backend/.env) first,
// then fall back to the repository root .env if present.
dotenv.config();

const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const envSchema = z.object({
  PORT: z
    .string({ required_error: 'PORT is required' })
    .trim()
    .min(1, 'PORT cannot be empty')
    .pipe(z.coerce.number().int().positive('PORT must be a positive integer')),
  SUPABASE_URL: z
    .string({ required_error: 'SUPABASE_URL is required' })
    .trim()
    .min(1, 'SUPABASE_URL cannot be empty')
    .url('SUPABASE_URL must be a valid URL'),
  SUPABASE_ANON_KEY: z
    .string({ required_error: 'SUPABASE_ANON_KEY is required' })
    .trim()
    .min(1, 'SUPABASE_ANON_KEY cannot be empty'),
  // Optional: only required for future administrative features (e.g., account deletion).
  // Must NOT be used on user-scoped requests.
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Environment validation failed. Server cannot start:');
  for (const issue of parsed.error.issues) {
    const key = issue.path.join('.') || 'ENV';
    console.error(`- ${key}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
