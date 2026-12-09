import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// The only place that reads `.env` — always relative to the repo root, whatever the cwd.
dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const schema = z.object({
  /** The Next.js app under test. */
  BASE_URL: z.url().default('http://localhost:3000'),
  /** Bootstrap admin (seeded in nest-boilerplate, no 2FA): only used to prepare test data. */
  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(1).optional(),
  /** Default timeout for assertions and actions (ms). */
  DEFAULT_TIMEOUT: z.coerce.number().int().positive().default(10_000),
  CI: z
    .string()
    .optional()
    .transform((value) => !!value && value !== 'false'),
});

function fail(problems: string[]): never {
  throw new Error(
    `Invalid environment variables:\n${problems.map((p) => `  - ${p}`).join('\n')}\n` +
      'Copy .env.example to .env and fill it in.',
  );
}

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  fail(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
}
const vars = parsed.data;

/**
 * Typed environment. Secrets are checked when first used, so `bddgen`,
 * lint and typecheck run without a `.env`.
 */
export const env = {
  baseUrl: vars.BASE_URL,
  defaultTimeout: vars.DEFAULT_TIMEOUT,
  isCI: vars.CI,

  get admin() {
    if (!vars.ADMIN_EMAIL || !vars.ADMIN_PASSWORD) {
      fail(['ADMIN_EMAIL and ADMIN_PASSWORD are required to run the tests']);
    }
    return { email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD };
  },
};
