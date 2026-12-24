import { POST as walkIn } from '@/app/api/dev/sign-in/route.dev';
import { PATCH as saveMe } from '@/app/api/me/route';
import { DELETE as leaveOthers } from '@/app/api/me/sessions/route';
import { POST as beginCode, PUT as confirmCode } from '@/app/api/me/two-factor/route';
import { POST as signInWithCode } from '@/app/api/sign-in/code/route';
import { POST as signInWithGoogle } from '@/app/api/sign-in/google/route';
import { POST as askForLink } from '@/app/api/sign-in/route';
import { POST as signOut } from '@/app/api/sign-out/route';
import { db } from '@/server/db';
import { sendMail } from '@/server/mail';
import { sessionFrom } from '@/server/session';
import { codeAt, stepAt } from '@/server/totp';
import { aPerson, call, signedIn } from './world';

jest.mock('@/server/mail', () => ({ sendMail: jest.fn() }));

const from = (address: string) => ({ 'x-forwarded-for': address });

describe('asking for a link', () => {
  test('answers the same for new, known and suspended addresses', async () => {
    await aPerson({ email: 'known@example.test' });
    await aPerson({ email: 'suspended@example.test', suspendedAt: new Date() });
    const answers = [];
    for (const who of ['new', 'known', 'suspended'])
      answers.push(await call(askForLink, { body: { email: `${who}@example.test` } }));
    expect(answers.map(({ status, body }) => [status, body])).toEqual(
      Array(3).fill([200, { next: '/sign-in?sent=1' }]),
    );
    expect(jest.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([
      'new@example.test',
      'known@example.test',
    ]);
  });

  test('cannot be used to fill up one mailbox from many addresses', async () => {
    const statuses = [];
    for (let i = 1; i <= 6; i++)
      statuses.push(
        (
          await call(askForLink, {
            body: { email: 'Target@example.test' },
            headers: from(`203.0.113.${i}`),
          })
        ).status,
      );
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  test('google is not there unless it is set up', async () => {
    expect((await call(signInWithGoogle, { body: {} })).status).toBe(404);
  });
});

describe('the second step', () => {
  test('stops guessing after six tries', async () => {
    const user = await aPerson();
    const first = await signedIn(user);
    const { secret } = (await call(beginCode, { as: first, method: 'POST' })).body;
    const now = stepAt(Date.now());
    await call(confirmCode, { as: first, method: 'PUT', body: { code: codeAt(secret, now) } });

    const second = await signedIn(user);
    const guess = (code: string) =>
      call(signInWithCode, { as: second, body: { code, next: '/pinned' } });
    // the setup above already used one of the six
    for (let i = 0; i < 5; i++) expect((await guess('000000')).status).toBe(400);
    expect((await guess(codeAt(secret, now + 1))).status).toBe(429);
    expect((await sessionFrom(second))?.twoFactor).toBe('needed');

    await db.rateLimit.deleteMany();
    expect(await guess(codeAt(secret, now + 1))).toMatchObject({
      status: 200,
      body: { next: '/pinned' },
    });
    expect((await sessionFrom(second))?.twoFactor).toBe('passed');
  });
});

describe('sessions', () => {
  test('signing out ends the session itself, not just the cookie', async () => {
    const cookie = await signedIn(await aPerson());
    const res = await call(signOut, { as: cookie, method: 'POST' });
    expect(res.status).toBe(303);
    expect(res.headers.get('set-cookie')).toMatch(/^aetch=; .*Max-Age=0/);
    expect(await sessionFrom(cookie)).toBeNull();
  });

  test('signing out everywhere else keeps this one and other people', async () => {
    const user = await aPerson();
    const [here, phone, other] = [
      await signedIn(user),
      await signedIn(user),
      await signedIn(await aPerson()),
    ];
    expect((await call(leaveOthers, { as: here, method: 'DELETE' })).status).toBe(204);
    expect(await sessionFrom(here)).not.toBeNull();
    expect(await sessionFrom(phone)).toBeNull();
    expect(await sessionFrom(other)).not.toBeNull();
  });
});

describe('names', () => {
  const save = (as: string, body: object) => call(saveMe, { as, method: 'PATCH', body });

  test('a newcomer picks one and goes on to where they were heading', async () => {
    const as = await signedIn(await aPerson({ username: null }));
    const res = await save(as, {
      username: 'Rosa',
      name: 'Rosa',
      taste: ['JAPANESE'],
      next: '/flash',
    });
    expect(res).toMatchObject({ status: 200, body: { next: '/flash' } });
    expect(await sessionFrom(as)).toMatchObject({ username: 'rosa' });
  });

  test.each(['ab', 'has space', '-dash', 'admin', 'Aetch', 'a'.repeat(31), '<b>x</b>'])(
    '%s is refused',
    async (username) => {
      expect((await save(await signedIn(await aPerson()), { username, name: 'X' })).status).toBe(
        400,
      );
    },
  );

  test('two people cannot have the same one', async () => {
    await aPerson({ username: 'taken' });
    const res = await save(await signedIn(await aPerson()), { username: 'TAKEN', name: 'X' });
    expect(res).toMatchObject({
      status: 409,
      body: { error: 'somebody already has that username' },
    });
  });

  test('nobody can promote themselves', async () => {
    const as = await signedIn(await aPerson({ username: 'sly' }));
    await save(as, { username: 'sly', name: 'X', isAdmin: true, email: 'other@example.test' });
    expect(await sessionFrom(as)).toMatchObject({ isAdmin: false });
    expect((await sessionFrom(as))?.email).not.toBe('other@example.test');
  });
});

test('the password-free sign-in is shut outside development', async () => {
  const user = await aPerson();
  const res = await call(walkIn, { body: { userId: user.id } });
  expect(res.status).toBe(404);
  expect(res.headers.get('set-cookie')).toBeNull();
});
