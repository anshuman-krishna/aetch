import { z } from 'zod';

const text = z.string().trim().min(1);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    APP_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:3000'),
    DATABASE_URL: z.string('is not set').trim().min(1),
    DATABASE_URL_DIRECT: text.optional(),
    AUTH_SECRET: z.string('is not set').min(32, 'needs at least 32 characters'),

    GOOGLE_CLIENT_ID: text.optional(),
    GOOGLE_CLIENT_SECRET: text.optional(),
    SMTP_URL: text.optional(),
    MAIL_FROM: text.default('aetch <no-reply@localhost>'),

    STORAGE_DIR: text.optional(),
    S3_ENDPOINT: z.url().optional(),
    S3_BUCKET: text.optional(),
    S3_REGION: text.default('auto'),
    S3_ACCESS_KEY: text.optional(),
    S3_SECRET_KEY: text.optional(),

    TRUSTED_PROXIES: z.coerce.number().int().min(1).max(5).default(1),
    CRON_SECRET: z.string().min(16, 'needs at least 16 characters').optional(),

    OPENAI_API_KEY: text.optional(),
    OPENAI_BASE_URL: z.url().default('https://api.openai.com/v1'),
    DRAWING_MODEL: text.default('gpt-image-2.6-flare'),
    DRAWINGS_PER_DAY: z.coerce.number().int().positive().default(50),
  })
  .superRefine(
    (env, ctx) => {
      const fail = (path: string, message: string) =>
        ctx.addIssue({ code: 'custom', path: [path], message });

      if (!!env.GOOGLE_CLIENT_ID !== !!env.GOOGLE_CLIENT_SECRET)
        fail('GOOGLE_CLIENT_ID', 'set both the google id and secret, or neither');
      if (env.S3_BUCKET && !(env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY))
        fail('S3_BUCKET', 'a bucket needs S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY too');

      if (env.NODE_ENV !== 'production') return;
      if (!env.GOOGLE_CLIENT_ID && !env.SMTP_URL)
        fail('SMTP_URL', 'nobody could sign in: set SMTP_URL, or the google id and secret');
      if (!env.S3_BUCKET && !env.STORAGE_DIR)
        fail(
          'S3_BUCKET',
          'uploads need a home: set the S3_* values, or STORAGE_DIR on a real disk',
        );
    },
    // also when a value above is wrong, so that everything missing is said at once
    { when: () => true },
  );

type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // `KEY=` in a .env file means "not set"
  const given = Object.fromEntries(Object.entries(source).filter(([, value]) => value));
  const result = schema.safeParse(given);
  if (result.success) return result.data;

  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
  throw new Error(`the environment is not ready:\n${problems.join('\n')}`);
}

let cached: Env | undefined;

export function env(): Env {
  return (cached ??= parseEnv(process.env));
}

/** For the start. Left to itself, next logs the error, goes on, and answers every page with a 500. */
export function envOrStop() {
  try {
    env();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
