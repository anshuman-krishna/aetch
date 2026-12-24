import { parseEnv } from '@/server/env';

const minimum = { DATABASE_URL: 'postgresql://x', AUTH_SECRET: 'x'.repeat(32) };
const production = {
  ...minimum,
  NODE_ENV: 'production',
  SMTP_URL: 'smtp://mail',
  STORAGE_DIR: '/data',
};

test('development needs a database and a secret, nothing else', () => {
  expect(parseEnv(minimum)).toMatchObject({ APP_URL: 'http://localhost:3000', TRUSTED_PROXIES: 1 });
});

test('names every value that is wrong, but never prints it', () => {
  const run = () => parseEnv({ AUTH_SECRET: 'hunter2', APP_URL: 'nope' });
  expect(run).toThrow(/APP_URL[^]*DATABASE_URL[^]*AUTH_SECRET/);
  expect(run).not.toThrow(/hunter2/);
});

test('an empty value counts as not set', () => {
  expect(parseEnv({ ...minimum, SMTP_URL: '', APP_URL: '' }).SMTP_URL).toBeUndefined();
});

test.each([
  ['nobody could sign in', { SMTP_URL: '' }],
  ['uploads need a home', { STORAGE_DIR: '' }],
  ['a bucket needs', { S3_BUCKET: 'flash' }],
  ['both the google id and secret', { GOOGLE_CLIENT_ID: 'id' }],
])('production refuses to start when %s', (message, change) => {
  expect(() => parseEnv({ ...production, ...change })).toThrow(message);
});

test('a complete production environment passes', () => {
  expect(parseEnv(production).NODE_ENV).toBe('production');
});
