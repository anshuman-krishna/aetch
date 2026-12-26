import { startSignIn } from '@/server/auth';
import { db } from '@/server/db';
import { sendMail, type Mail } from '@/server/mail';
import { route } from '@/server/route';
import { hashToken, sessionFrom } from '@/server/session';
import { GET as callback } from '@/app/api/auth/callback/[provider]/route';
import { aPerson, call, signedIn } from './world';

jest.mock('@/server/mail', () => ({ sendMail: jest.fn() }));
const mailed = jest.mocked(sendMail);

async function askForLink(email: string, next = '/') {
  mailed.mockClear();
  const start = await startSignIn('email', { email, callbackUrl: next });
  const mail = mailed.mock.calls[0]?.[0] as Mail | undefined;
  const link = mail?.text.match(/https?:\S+/)?.[0];
  return { start, mail, query: link ? new URL(link).search : '', link };
}

async function open(query: string) {
  const res = await callback(new Request(`http://localhost:3000/api/auth/callback/email${query}`), {
    params: Promise.resolve({ provider: 'email' }),
  });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('aetch='));
  return { to: res.headers.get('location'), cookie };
}

test('a mailed link signs a new person in, once', async () => {
  const { mail, link, query } = await askForLink('New.Person@Example.test', '/flash');
  expect(mail?.to).toBe('new.person@example.test');
  expect(link).toMatch(/^http:\/\/localhost:3000\/sign-in\/open\?/);

  const first = await open(query);
  expect(first.to).toBe('http://localhost:3000/flash');
  expect(first.cookie).toMatch(/HttpOnly/i);
  expect(first.cookie).toMatch(/SameSite=Lax/i);

  const me = await sessionFrom(first.cookie!.split(';')[0]);
  expect(me).toMatchObject({ email: 'new.person@example.test', username: null, twoFactor: 'off' });

  const second = await open(query);
  expect(second.cookie).toBeUndefined();
  expect(second.to).toContain('/sign-in?error=Verification');
});

test('the cookie is not what the database holds', async () => {
  const { cookie } = await open((await askForLink('digest@example.test')).query);
  const token = decodeURIComponent(cookie!.split(';')[0].slice('aetch='.length));
  const user = await db.user.findUniqueOrThrow({
    where: { email: 'digest@example.test' },
    include: { sessions: true },
  });
  expect(user.sessions[0].sessionToken).toBe(hashToken(token));
  expect(user.sessions[0].sessionToken).not.toContain(token);
  // so a stolen row is no use as a cookie
  expect(await sessionFrom(`aetch=${user.sessions[0].sessionToken}`)).toBeNull();
});

test.each(['%', '%zz', 'abc%', '%E0%A4%A', '', '='])(
  'a mangled cookie (%j) is a visitor, not a broken page',
  async (value) => {
    expect(await sessionFrom(`aetch=${value}`)).toBeNull();
    const who = route({ who: 'anyone' }, ({ me }) => ({ me }));
    expect(await call(who, { as: `aetch=${value}` })).toMatchObject({
      status: 200,
      body: { me: null },
    });
    const members = route({ who: 'member' }, () => ({}));
    expect((await call(members, { as: `aetch=${value}` })).status).toBe(401);
  },
);

test('a mangled cookie of somebody else on the domain does not sign anybody out', async () => {
  const person = await aPerson();
  const cookie = await signedIn(person);
  expect(await sessionFrom(`theirs=%; ${cookie}; more=%zz`)).toMatchObject({ id: person.id });
});

test('two people opening one link at once get one session', async () => {
  const { query } = await askForLink('race@example.test');
  const opened = await Promise.all([open(query), open(query), open(query)]);
  expect(opened.filter(({ cookie }) => cookie)).toHaveLength(1);
});

test('an old link has expired', async () => {
  const { query } = await askForLink('late@example.test');
  const { count } = await db.verificationToken.updateMany({
    where: { identifier: 'late@example.test' },
    data: { expires: new Date(Date.now() - 1000) },
  });
  expect(count).toBe(1);
  expect((await open(query)).cookie).toBeUndefined();
});

test('a link cannot be bent to another address', async () => {
  await aPerson({ email: 'victim@example.test' });
  const { query } = await askForLink('attacker@example.test');
  const bent = query.replace('attacker%40', 'victim%40');
  expect(bent).not.toBe(query);
  expect((await open(bent)).cookie).toBeUndefined();
  expect((await open(query)).cookie).toBeDefined();
});

test('the way back stays on this site', async () => {
  const { query } = await askForLink('away@example.test', 'https://evil.example/');
  expect((await open(query)).to).toBe('http://localhost:3000');
});

test('suspended people get neither a link nor a session', async () => {
  await aPerson({ email: 'gone@example.test', suspendedAt: new Date() });
  const { start, mail } = await askForLink('gone@example.test');
  expect(start.refused).toBe(true);
  expect(mail).toBeUndefined();

  const { query } = await askForLink('soon@example.test');
  await aPerson({ email: 'soon@example.test', suspendedAt: new Date() });
  expect((await open(query)).cookie).toBeUndefined();
});

test('two readings of one address go to one mailbox', async () => {
  const { start, mail } = await askForLink('"attacker@evil.example"@example.test');
  expect(start.refused).toBe(true);
  expect(mail).toBeUndefined();
});
