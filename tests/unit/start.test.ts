import { register } from '@/instrumentation';

test('a server without its settings does not start, and says what is missing', async () => {
  jest.replaceProperty(process, 'env', {
    NODE_ENV: 'production',
    NEXT_RUNTIME: 'nodejs',
    AUTH_SECRET: 'x'.repeat(32),
  });
  await expect(register()).rejects.toThrow(/DATABASE_URL[^]*SMTP_URL[^]*S3_BUCKET/);
});
