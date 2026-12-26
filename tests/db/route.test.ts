import { z } from 'zod';
import { HttpError, readUpload, route, type Who } from '@/server/route';
import { aPerson, call, signedIn } from './world';

const ok = () => ({ ok: true });

describe('who may call', () => {
  const as: Record<string, string | undefined> = {};

  beforeAll(async () => {
    const styled = { create: { name: 'Ink', slug: 'ink' } };
    const shop = { create: { name: 'Shop', slug: 'shop', city: 'Lisbon', country: 'Portugal' } };
    const on = { totpEnabledAt: new Date() };
    as.newcomer = await signedIn(await aPerson({ username: null }));
    as.member = await signedIn(await aPerson());
    as.owesCode = await signedIn(await aPerson({ ...on, isAdmin: true }));
    as.artist = await signedIn(await aPerson({ artist: styled }));
    as.owner = await signedIn(await aPerson({ shop }));
    as.adminNoCode = await signedIn(await aPerson({ isAdmin: true }));
    as.admin = await signedIn(await aPerson({ ...on, isAdmin: true }), { twoFactorAt: new Date() });
    as.suspended = await signedIn(await aPerson({ suspendedAt: new Date() }));
    as.expired = await signedIn(await aPerson(), { expires: new Date(Date.now() - 1000) });
    as.forged = 'aetch=not-a-session';
  });

  const table: [Who, Record<string, number>][] = [
    ['anyone', { nobody: 200, member: 200, owesCode: 200 }],
    ['session', { nobody: 401, owesCode: 200, newcomer: 200, suspended: 401, expired: 401 }],
    ['newcomer', { nobody: 401, owesCode: 401, newcomer: 200, member: 200 }],
    ['member', { nobody: 401, forged: 401, owesCode: 401, newcomer: 403, member: 200 }],
    ['artist', { nobody: 401, member: 403, artist: 200, owner: 403 }],
    ['shop', { nobody: 401, member: 403, artist: 403, owner: 200 }],
    [
      'admin',
      { nobody: 401, member: 404, artist: 404, adminNoCode: 403, owesCode: 401, admin: 200 },
    ],
    ['cron', { nobody: 404, member: 404, admin: 404 }],
  ];

  test.each(table)('%s', async (who, expected) => {
    const handler = route({ who }, ok);
    const got: Record<string, number> = {};
    for (const name of Object.keys(expected))
      got[name] = (await call(handler, { as: as[name] })).status;
    expect(got).toEqual(expected);
  });
});

describe('the scheduler', () => {
  const handler = route({ who: 'cron' }, ok);
  const by = (authorization: string) => call(handler, { headers: { authorization } });

  test('gets in with the secret and only with the secret', async () => {
    expect((await by('Bearer cron-secret-for-tests')).status).toBe(200);
    expect((await by('Bearer cron-secret-for-testz')).status).toBe(404);
    expect((await by('Bearer undefined')).status).toBe(404);
    expect((await call(handler, { path: '/api/x?token=cron-secret-for-tests' })).status).toBe(404);
  });
});

describe('writes', () => {
  const handler = route(
    { who: 'anyone', body: z.object({ name: z.string().max(5) }) },
    ({ body }) => body,
  );

  test('take json that fits the schema and drop fields nobody asked for', async () => {
    const res = await call(handler, { body: { name: 'ana', isAdmin: true } });
    expect(res).toMatchObject({ status: 200, body: { name: 'ana' } });
    expect(res.body).not.toHaveProperty('isAdmin');
  });

  test.each([
    ['cross-site', { 'sec-fetch-site': 'cross-site' }],
    ['same-site', { 'sec-fetch-site': 'same-site' }],
    ['none', { 'sec-fetch-site': 'none' }],
    ['an old browser elsewhere', { 'sec-fetch-site': '', origin: 'https://evil.example' }],
    ['no origin at all', { 'sec-fetch-site': '' }],
  ])('refuse a request that is %s', async (_, headers) => {
    expect((await call(handler, { body: { name: 'ana' }, headers })).status).toBe(403);
  });

  test('accept an old browser on our own origin', async () => {
    const headers = { 'sec-fetch-site': '', origin: 'http://localhost:3000' };
    expect((await call(handler, { body: { name: 'ana' }, headers })).status).toBe(200);
  });

  test('refuse other content types, broken json and big bodies', async () => {
    const send = (body: BodyInit, type = 'application/json') =>
      handler(
        new Request('http://localhost:3000/api/x', {
          method: 'POST',
          headers: { 'sec-fetch-site': 'same-origin', 'content-type': type },
          body,
        }),
      );
    expect((await send('{"name":"ana"}', 'text/plain')).status).toBe(415);
    expect((await send('{"name":')).status).toBe(400);
    expect((await send(JSON.stringify({ name: 'a'.repeat(70_000) }))).status).toBe(413);
  });
});

describe('forms', () => {
  const fields = z.object({ note: z.string().max(5) });
  const handler = route({ who: 'anyone' }, async ({ req }) => {
    const form = await readUpload(req, 1000, fields);
    return { ...form.fields, bytes: form.file?.length ?? 0 };
  });
  const form = (given: string, file?: string) => {
    const data = new FormData();
    data.set('fields', given);
    if (file) data.set('file', new Blob([file]));
    return data;
  };

  test('hand over the file and the checked fields', async () => {
    const res = await call(handler, { form: form('{"note":"hi","isAdmin":true}', 'abc') });
    expect(res.body).toEqual({ note: 'hi', bytes: 3 });
    expect((await call(handler, { form: form('{"note":"hi"}') })).body).toEqual({
      note: 'hi',
      bytes: 0,
    });
  });

  test('refuse fields that do not fit, broken fields and big files', async () => {
    expect((await call(handler, { form: form('{"note":"too long"}') })).status).toBe(400);
    expect((await call(handler, { form: form('{"note":') })).status).toBe(400);
    expect((await call(handler, { form: form('{}', 'x'.repeat(2000)) })).status).toBe(413);
  });

  test('are cut off by what arrives, not by what was announced', async () => {
    const endless = new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(400)) });
    const req = new Request('http://localhost:3000/api/x', {
      method: 'POST',
      headers: {
        'sec-fetch-site': 'same-origin',
        'content-type': 'multipart/form-data; boundary=x',
      },
      body: endless,
      duplex: 'half',
    } as RequestInit);
    expect((await handler(req)).status).toBe(413);
  });
});

describe('failures', () => {
  test('say what the caller can use', async () => {
    const handler = route({ who: 'anyone' }, () => {
      throw new HttpError(409, 'that slot is taken');
    });
    expect(await call(handler)).toMatchObject({
      status: 409,
      body: { error: 'that slot is taken' },
    });
  });

  test('never leak what went wrong inside', async () => {
    const handler = route({ who: 'anyone' }, () => {
      throw new Error('connect ECONNREFUSED postgres://admin:hunter2@10.0.0.5');
    });
    const { status, body } = await call(handler);
    expect(status).toBe(500);
    expect(body.error).toMatch(/^something broke on our side \([0-9a-f]{8}\)$/);
  });

  test('a zero character is turned away before the database stumbles over it', async () => {
    const said = route({ who: 'anyone', body: z.object({ text: z.string() }) }, ({ body }) => body);
    const send = (text: string) => call(said, { body: { text } });
    expect((await send('a\0b')).status).toBe(400);
    // somebody may well write about one
    expect((await send('a\\u0000b')).body).toEqual({ text: 'a\\u0000b' });
    expect((await call(route({ who: 'anyone' }, ok), { path: '/api/x?q=%00' })).status).toBe(400);
  });

  test('a malformed id looks like a missing thing', async () => {
    const handler = route({ who: 'anyone', params: z.object({ id: z.cuid() }) }, ok);
    expect((await call(handler, { params: { id: "' OR 1=1" } })).status).toBe(404);
  });
});

test('answers are not cached unless a handler says so', async () => {
  const plain = await call(route({ who: 'anyone' }, ok));
  expect(plain.headers.get('cache-control')).toBe('private, no-store');
  const open = route(
    { who: 'anyone' },
    () => new Response('', { headers: { 'cache-control': 'public' } }),
  );
  expect((await call(open)).headers.get('cache-control')).toBe('public');
  const away = await call(
    route({ who: 'anyone' }, () => Response.redirect('http://localhost:3000/')),
  );
  expect(away.headers.get('cache-control')).toBe('private, no-store');
});

test('too many calls are turned away with a time to come back', async () => {
  const handler = route({ who: 'anyone', limit: 'code' }, ok);
  const headers = { 'x-forwarded-for': '203.0.113.9' };
  for (let i = 0; i < 6; i++) expect((await call(handler, { headers })).status).toBe(200);
  const res = await call(handler, { headers });
  expect(res.status).toBe(429);
  expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  // writing another address in front does not make a new caller
  const spoofed = { 'x-forwarded-for': '1.2.3.4, 203.0.113.9' };
  expect((await call(handler, { headers: spoofed })).status).toBe(429);
});
