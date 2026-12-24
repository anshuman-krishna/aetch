import type { NextConfig } from 'next';

async function configFor(mode: string): Promise<NextConfig> {
  jest.resetModules();
  jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: mode } as typeof process.env);
  return (await import('../../next.config')).default;
}
afterEach(() => jest.restoreAllMocks());

test('a production build cannot see the development-only pages', async () => {
  expect((await configFor('development')).pageExtensions).toContain('dev.ts');
  for (const mode of ['production', 'test'])
    expect((await configFor(mode)).pageExtensions).toEqual(['ts', 'tsx']);
});
