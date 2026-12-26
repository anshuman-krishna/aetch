import { db } from '@/server/db';
import { clientAddress, take } from '@/server/limits';

test('allows the set number of uses and says how long to wait', async () => {
  const uses = [];
  for (let i = 0; i < 7; i++) uses.push(await take('code', 'ana'));
  expect(uses.map((use) => use.ok)).toEqual([true, true, true, true, true, true, false]);
  expect(uses[6].retryAfter).toBeGreaterThan(890);
});

test('people and rules are counted apart', async () => {
  for (let i = 0; i < 7; i++) await take('code', 'bo');
  expect((await take('code', 'cy')).ok).toBe(true);
  expect((await take('mail', 'bo')).ok).toBe(true);
});

test('starts again once the window is over', async () => {
  for (let i = 0; i < 7; i++) await take('code', 'di');
  await db.$executeRaw`UPDATE "RateLimit" SET "resetsAt" = now() - interval '1 second'`;
  const { ok, retryAfter } = await take('code', 'di');
  expect(ok).toBe(true);
  expect(retryAfter).toBeGreaterThan(890);
});

test('does not lose count when requests arrive together', async () => {
  const uses = await Promise.all(Array.from({ length: 30 }, () => take('code', 'ed')));
  expect(uses.filter((use) => use.ok)).toHaveLength(6);
});

test('keeps no addresses', async () => {
  await take('read', '198.51.100.7');
  const rows = await db.rateLimit.findMany();
  expect(rows).not.toHaveLength(0);
  expect(JSON.stringify(rows)).not.toContain('198.51.100');
});

describe('clientAddress', () => {
  const from = (value: string) => clientAddress(new Headers({ 'x-forwarded-for': value }));

  test('believes the proxy, not what the caller wrote in front of it', () => {
    expect(from('6.6.6.6, 198.51.100.7')).toBe('198.51.100.7');
    expect(from('198.51.100.7')).toBe('198.51.100.7');
  });

  test('is a constant without a proxy header', () => {
    expect(clientAddress(new Headers())).toBe('unknown');
  });
});
