test('without DATABASE_URL nothing connects anywhere, least of all to localhost', async () => {
  delete process.env.DATABASE_URL;
  const { db } = await import('@/server/db');
  await expect(db.$queryRaw`SELECT 1`).rejects.toThrow(/database-url-is-not-set\.invalid/);
});
