import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { DELETE } from '@/app/api/try-ons/[id]/route';
import { POST } from '@/app/api/try-ons/route';
import { GET as file } from '@/app/files/[kind]/[id]/[size]/route';
import { db } from '@/server/db';
import { aPerson, call, signedIn } from './world';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aetch-tryons-'));
  process.env.STORAGE_DIR = dir;
});
afterAll(() => rm(dir, { recursive: true, force: true }));

const anArm = () =>
  sharp({ create: { width: 80, height: 100, channels: 3, background: '#c98' } })
    .jpeg()
    .toBuffer();

async function form(fields: object, picture?: Buffer) {
  const data = new FormData();
  data.set('fields', JSON.stringify(fields));
  data.set('file', new Blob([new Uint8Array(picture ?? (await anArm()))]));
  return data;
}

async function aDesign() {
  const user = await aPerson();
  const artist = await db.artist.create({
    data: { userId: user.id, name: 'Ink', slug: `ink-${user.id}`, timeZone: 'Europe/Lisbon' },
  });
  return db.design.create({
    data: {
      artistId: artist.id,
      title: 'Rose',
      slug: `rose-${user.id}`,
      kind: 'FLASH',
      imageKey: 'designs/none',
      width: 10,
      height: 10,
      palette: 'BLACK',
      detail: 'SIMPLE',
      styles: ['TRADITIONAL'],
    },
  });
}

const look = (key: string, as?: string) => {
  const [kind, id] = key.split('/');
  return call(file, { as, params: { kind, id, size: 'full' } });
};

test('keeping a try-on stores the picture for its owner only, and letting go removes it', async () => {
  const me = await aPerson();
  const as = await signedIn(me);
  const design = await aDesign();
  const made = await call(POST, {
    as,
    form: await form({ designId: design.id, widthCm: 6.2, placement: 'FOREARM' }),
  });
  expect(made.status).toBe(200);
  const kept = await db.tryOn.findUniqueOrThrow({ where: { id: made.body.id } });
  expect(kept).toMatchObject({ userId: me.id, designId: design.id, widthCm: 6.2 });

  const stranger = await signedIn(await aPerson());
  expect((await look(kept.imageKey, as)).status).toBe(200);
  expect((await look(kept.imageKey, stranger)).status).toBe(404);
  expect((await look(kept.imageKey)).status).toBe(404);

  const params = { id: kept.id };
  expect((await call(DELETE, { as: stranger, method: 'DELETE', params })).status).toBe(404);
  expect((await call(DELETE, { as, method: 'DELETE', params })).status).toBe(204);
  expect(await db.tryOn.count()).toBe(0);
  expect((await look(kept.imageKey, as)).status).toBe(404);
});

test('it needs an account, a real picture and a size that fits on a person', async () => {
  const as = await signedIn(await aPerson());
  expect((await call(POST, { form: await form({ widthCm: 5 }) })).status).toBe(401);
  expect((await call(POST, { as, form: await form({ widthCm: 500 }) })).status).toBe(400);
  const text = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
  expect((await call(POST, { as, form: await form({ widthCm: 5 }, text) })).status).toBe(415);
  expect(await db.tryOn.count()).toBe(0);
});

test('nobody can keep one in somebody else’s name', async () => {
  const [me, victim] = [await aPerson(), await aPerson()];
  const as = await signedIn(me);
  await call(POST, { as, form: await form({ widthCm: 5, userId: victim.id, imageKey: 'x' }) });
  const [kept] = await db.tryOn.findMany();
  expect(kept.userId).toBe(me.id);
  expect(kept.imageKey).toMatch(/^tryons\/[0-9a-f]{32}$/);
});

test('a drawing that is gone does not get in the way', async () => {
  const as = await signedIn(await aPerson());
  const body = await form({ designId: 'c'.padEnd(25, '0'), widthCm: 5 });
  expect((await call(POST, { as, form: body })).status).toBe(200);
  expect(await db.tryOn.findFirst()).toMatchObject({ designId: null });
});

test('a hundred is enough', async () => {
  const me = await aPerson();
  await db.tryOn.createMany({
    data: Array.from({ length: 100 }, () => ({ userId: me.id, imageKey: 'tryons/x', widthCm: 5 })),
  });
  const res = await call(POST, { as: await signedIn(me), form: await form({ widthCm: 5 }) });
  expect(res.status).toBe(409);
});
