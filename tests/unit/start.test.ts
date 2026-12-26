import { register } from '@/instrumentation';

test('a server without its settings says everything that is missing, and stops', async () => {
  jest.replaceProperty(process, 'env', {
    NODE_ENV: 'production',
    NEXT_RUNTIME: 'nodejs',
    AUTH_SECRET: 'x'.repeat(32),
  });
  const said = jest.spyOn(console, 'error').mockImplementation();
  const exit = jest.spyOn(process, 'exit').mockImplementation(() => {
    throw new Error('stopped');
  });
  await expect(register()).rejects.toThrow('stopped');
  expect(exit).toHaveBeenCalledWith(1);
  expect(said.mock.calls).toEqual([
    [expect.stringMatching(/DATABASE_URL: is not set[^]*SMTP_URL[^]*S3_BUCKET/)],
  ]);
});
