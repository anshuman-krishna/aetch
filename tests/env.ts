import { workerDatabase } from './db/databases';

Object.assign(process.env, {
  APP_URL: 'http://localhost:3000',
  AUTH_SECRET: 'a secret for tests, long enough to pass',
  DATABASE_URL: workerDatabase(process.env.JEST_WORKER_ID ?? '1'),
  CRON_SECRET: 'cron-secret-for-tests',
  LOG_LEVEL: 'silent',
});
for (const name of ['SMTP_URL', 'GOOGLE_CLIENT_ID', 'S3_BUCKET', 'OPENAI_API_KEY'])
  delete process.env[name];
