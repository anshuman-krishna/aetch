import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DELETE as throwAway } from '@/app/api/drawings/[id]/route';
import { POST as ask } from '@/app/api/drawings/route';
import { GET as file } from '@/app/files/[kind]/[id]/[size]/route';
import { db } from '@/server/db';
import { drawingsOf } from '@/server/drawings';
import { load } from '@/server/storage';
import { letters } from './letters';
import { aPicture, ownFolder } from './uploads';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

ownFolder();

interface Asked {
  authorization?: string;
  path?: string;
  body: Record<string, string>;
}

/** Stands in for the image service, and remembers what it was told. */
const asked: Asked[] = [];
let answer: () => Promise<{ status?: number; body: unknown }>;
let service: Server;

const aGoodOne = async () => ({
  body: { data: [{ b64_json: (await aPicture()).toString('base64') }] },
});

beforeAll(async () => {
  service = createServer((req, res) => {
    let text = '';
    req.on('data', (chunk) => (text += chunk));
    req.on('end', async () => {
      const { authorization } = req.headers;
      asked.push({ authorization, path: req.url, body: JSON.parse(text) });
      const { status = 200, body } = await answer();
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    });
  });
  await new Promise<void>((ready) => service.listen(0, '127.0.0.1', ready));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(service.address() as AddressInfo).port}/v1/`;
  process.env.OPENAI_API_KEY = 'key-for-tests';
  process.env.DRAWINGS_PER_DAY = '3';
});
afterEach(letters);
afterAll(() => service.close());

beforeEach(async () => {
  asked.length = 0;
  answer = aGoodOne;
  await db.rateLimit.deleteMany();
});

const somebody = async () => {
  const user = await aPerson({ name: 'Somebody Real' });
  return { user, as: await signedIn(user) };
};
const order = (as: string, body: object = {}) =>
  call(ask, { as, body: { idea: 'a heron on one leg', placement: 'CALF', ...body } });
const onlyOne = (userId: string) => db.drawing.findFirstOrThrow({ where: { userId } });
const open = (as: string | undefined, imageKey: string, size = 'full') => {
  const [kind, id] = imageKey.split('/');
  return call(file, { as, params: { kind, id, size } });
};

test('answers at once, draws later, and says when it is there', async () => {
  const { user, as } = await somebody();
  let go!: () => void;
  const drawn = new Promise<void>((resolve) => (go = resolve));
  answer = async () => {
    await drawn;
    return aGoodOne();
  };
  expect((await order(as)).status).toBe(204);
  expect(await onlyOne(user.id)).toMatchObject({ status: 'PENDING', imageKey: null });
  go();
  await letters();
  const drawing = await onlyOne(user.id);
  expect(drawing).toMatchObject({ status: 'READY', idea: 'a heron on one leg' });
  expect(await db.notification.findMany({ where: { userId: user.id } })).toMatchObject([
    { kind: 'DRAWING', text: 'Your drawing is there', href: '/draw' },
  ]);
  const { headers, status } = await open(as, drawing.imageKey!);
  expect([status, headers.get('content-type')]).toEqual([200, 'image/webp']);
});

test('the service learns what to draw, and not for whom', async () => {
  const { user, as } = await somebody();
  await order(as);
  await order(as, { idea: 'the same heron, asleep' });
  await letters();
  const [first, second] = asked;
  expect(first).toMatchObject({
    authorization: 'Bearer key-for-tests',
    path: '/v1/images/generations',
    body: { size: '1024x1536', output_format: 'png', background: 'opaque' },
  });
  expect(first.body.prompt).toContain('a heron on one leg');
  const told = JSON.stringify(asked);
  for (const secret of [user.id, user.email, user.username!, 'Somebody'])
    expect(told).not.toContain(secret);
  expect(first.body.safety_identifier).toBe(second.body.safety_identifier);
  const other = await somebody();
  await order(other.as);
  await letters();
  expect(asked.at(-1)!.body.safety_identifier).not.toBe(first.body.safety_identifier);
});

test.each([
  ['refused', { status: 400, body: { error: { code: 'moderation_blocked' } } }, 'REFUSED'],
  ['down', { status: 500, body: 'oops' }, 'FAILED'],
  ['out of its mind', { body: { data: [] } }, 'FAILED'],
  ['sending something else', { body: { data: [{ b64_json: 'bm90IGEgcGljdHVyZQ==' }] } }, 'FAILED'],
])('a service that is %s', async (_, body, status) => {
  answer = async () => body;
  const { user, as } = await somebody();
  await order(as);
  await letters();
  expect(await onlyOne(user.id)).toMatchObject({ status, imageKey: null });
  expect(asked).toHaveLength(1);
  expect(await db.notification.count({ where: { userId: user.id } })).toBe(1);
});

test('nobody else can open one or throw it away', async () => {
  const [{ user, as }, stranger] = [await somebody(), await somebody()];
  await order(as);
  await letters();
  const { id, imageKey } = await onlyOne(user.id);
  for (const who of [stranger.as, undefined]) expect((await open(who, imageKey!)).status).toBe(404);
  const remove = (who: string) => call(throwAway, { as: who, method: 'DELETE', params: { id } });
  expect((await remove(stranger.as)).status).toBe(404);
  expect((await remove(as)).status).toBe(204);
  expect((await open(as, imageKey!)).status).toBe(404);
  expect(await load(`${imageKey}/full.webp`)).toBeNull();
});

test('one thrown away while it is being drawn leaves nothing behind', async () => {
  const { user, as } = await somebody();
  let done!: () => void;
  const arrived = new Promise<void>((resolve) => (done = resolve));
  answer = async () => {
    const { id } = await onlyOne(user.id);
    expect((await call(throwAway, { as, method: 'DELETE', params: { id } })).status).toBe(204);
    done();
    return aGoodOne();
  };
  await order(as);
  await arrived;
  await letters();
  expect(await db.drawing.count({ where: { userId: user.id } })).toBe(0);
  expect(await db.notification.count({ where: { userId: user.id } })).toBe(0);
});

test('one the server forgot about does not wait for ever', async () => {
  const { user } = await somebody();
  const at = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  for (const createdAt of [at(1), at(10)])
    await db.drawing.create({ data: { userId: user.id, idea: 'x', createdAt } });
  const { drawings } = await drawingsOf(user.id, 1);
  expect(drawings.map(({ status }) => status)).toEqual(['PENDING', 'FAILED']);
});

test('there is an end to it every day, for everybody together', async () => {
  const people = await Promise.all(Array.from({ length: 5 }, somebody));
  const answers = await Promise.all(people.map(({ as }) => order(as)));
  expect(answers.map(({ status }) => status).toSorted()).toEqual([204, 204, 204, 429, 429]);
  await letters();
  expect(asked).toHaveLength(3);
});

test('needs an idea or something to hide, and somebody signed in', async () => {
  const { as } = await somebody();
  expect((await order(as, { idea: '' })).status).toBe(400);
  expect((await order(as, { idea: 'x'.repeat(501) })).status).toBe(400);
  expect((await order(as, { idea: null, covers: 'a faded name' })).status).toBe(204);
  expect((await call(ask, { body: { idea: 'a heron' } })).status).toBe(401);
});
