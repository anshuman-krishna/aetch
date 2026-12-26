import { db } from '@/server/db';
import { sessionFrom, type Me } from '@/server/session';
import { codeAt, stepAt } from '@/server/totp';
import {
  beginTwoFactor,
  confirmTwoFactor,
  endTwoFactor,
  passTwoFactor,
  renewRecoveryCodes,
  seal,
  unseal,
} from '@/server/two-factor';
import { aPerson, signedIn } from './world';

const start = 1_700_000_000_000;
let clock = start;
const codeNow = (secret: string) => codeAt(secret, stepAt(clock));

beforeEach(() => {
  clock = start;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => jest.restoreAllMocks());

async function withTwoFactor() {
  const user = await aPerson();
  const cookie = await signedIn(user, { expires: new Date('2100-01-01') });
  const me = (await sessionFrom(cookie)) as Me;
  const { secret } = await beginTwoFactor(me);
  const recovery = await confirmTwoFactor(me, codeNow(secret));
  clock += 30_000;
  return { user, cookie, me, secret, recovery };
}

test('is on for every session but the one that set it up', async () => {
  const user = await aPerson();
  const here = await signedIn(user, { expires: new Date('2100-01-01') });
  const elsewhere = await signedIn(user, { expires: new Date('2100-01-01') });
  const me = (await sessionFrom(here)) as Me;
  const { secret, uri } = await beginTwoFactor(me);
  expect(uri).toContain(secret);
  expect((await sessionFrom(here))?.twoFactor).toBe('off');

  await expect(confirmTwoFactor(me, '000000')).rejects.toThrow('does not match');
  const recovery = await confirmTwoFactor(me, codeNow(secret));
  expect(new Set(recovery).size).toBe(10);
  expect((await sessionFrom(here))?.twoFactor).toBe('passed');
  expect((await sessionFrom(elsewhere))?.twoFactor).toBe('needed');
});

test('a borrowed session cannot swap or remove the secret', async () => {
  const { me, user } = await withTwoFactor();
  const before = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  await expect(beginTwoFactor(me)).rejects.toMatchObject({ status: 409 });
  await expect(endTwoFactor(me, '123456')).rejects.toMatchObject({ status: 400 });
  expect(await db.user.findUniqueOrThrow({ where: { id: user.id } })).toEqual(before);
});

test('a code lets one session in, once', async () => {
  const { user, secret } = await withTwoFactor();
  const cookie = await signedIn(user, { expires: new Date('2100-01-01') });
  const me = (await sessionFrom(cookie)) as Me;
  const code = codeNow(secret);
  const tries = await Promise.allSettled([1, 2, 3].map(() => passTwoFactor(me, code)));
  expect(tries.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
  expect((await sessionFrom(cookie))?.twoFactor).toBe('passed');
});

test('an earlier code is dead once a later one was used', async () => {
  const { me, secret } = await withTwoFactor();
  const earlier = codeNow(secret);
  clock += 30_000;
  await passTwoFactor(me, codeNow(secret));
  await expect(passTwoFactor(me, earlier)).rejects.toThrow('already used');
});

test('each recovery code works once, however it is typed', async () => {
  const { me, recovery } = await withTwoFactor();
  await passTwoFactor(me, recovery[0].toLowerCase().replaceAll('-', ' '));
  await expect(passTwoFactor(me, recovery[0])).rejects.toThrow('already used');
  await passTwoFactor(me, recovery[1]);

  const renewed = await renewRecoveryCodes(me, recovery[2]);
  await expect(passTwoFactor(me, recovery[3])).rejects.toThrow();
  await passTwoFactor(me, renewed[0]);
});

test('turning it off takes a code and forgets everything', async () => {
  const { me, user, secret } = await withTwoFactor();
  await endTwoFactor(me, codeNow(secret));
  expect(await db.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
    totpSecret: null,
    totpEnabledAt: null,
    recoveryCodes: [],
  });
});

test('neither secret nor recovery codes are readable in the database', async () => {
  const { user, secret, recovery } = await withTwoFactor();
  const saved = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  expect(saved.totpSecret).toBeTruthy();
  expect(saved.recoveryCodes).toHaveLength(recovery.length);
  const row = JSON.stringify(saved);
  expect(row).not.toContain(secret);
  for (const code of recovery) expect(row).not.toContain(code);
});

test('a sealed secret that was tampered with does not open', () => {
  const sealed = Buffer.from(seal('JBSWY3DPEHPK3PXP'), 'base64url');
  sealed[sealed.length - 1] ^= 1;
  expect(() => unseal(sealed.toString('base64url'))).toThrow();
});
