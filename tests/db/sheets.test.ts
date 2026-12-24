import { DELETE as takeOff, PUT as putOn } from '@/app/api/sheets/[id]/items/route';
import { DELETE as throwAway, PATCH as edit } from '@/app/api/sheets/[id]/route';
import { POST as start } from '@/app/api/sheets/route';
import { db } from '@/server/db';
import { aPerson, call, signedIn } from './world';

async function setup() {
  const artist = await aPerson({
    artist: { create: { name: 'Ink', slug: `ink-${Math.random()}` } },
  });
  const { id: artistId } = await db.artist.findUniqueOrThrow({ where: { userId: artist.id } });
  const design = await db.design.create({
    data: {
      title: 'Bee',
      slug: `bee-${Math.random()}`,
      imageKey: 'designs/0123456789',
      width: 1,
      height: 1,
      artistId,
    },
  });
  const [owner, other] = await Promise.all([aPerson(), aPerson()]);
  const [as, stranger] = await Promise.all([signedIn(owner), signedIn(other)]);
  const res = await call(start, { as, body: { title: 'Left arm', designId: design.id } });
  return { as, stranger, owner, design, params: { id: res.body.id as string } };
}

test('a sheet starts private, with the drawing it was started from', async () => {
  const { params, design } = await setup();
  const sheet = await db.sheet.findUniqueOrThrow({ where: params, include: { items: true } });
  expect(sheet).toMatchObject({ title: 'Left arm', slug: 'left-arm', isPublic: false });
  expect(sheet.items.map(({ designId }) => designId)).toEqual([design.id]);
});

test('drawings go on and off, once each', async () => {
  const { as, design, params } = await setup();
  const body = { designId: design.id };
  const count = () => db.sheetItem.count({ where: { sheetId: params.id } });
  await call(putOn, { as, method: 'PUT', params, body });
  expect(await count()).toBe(1);
  await call(takeOff, { as, method: 'DELETE', params, body });
  expect(await count()).toBe(0);
});

test('nobody else can touch it', async () => {
  const { stranger: as, design, params } = await setup();
  const body = { designId: design.id };
  expect((await call(putOn, { as, method: 'PUT', params, body })).status).toBe(404);
  expect((await call(edit, { as, method: 'PATCH', params, body: { title: 'Hers' } })).status).toBe(
    404,
  );
  expect((await call(throwAway, { as, method: 'DELETE', params })).status).toBe(404);
  await call(takeOff, { as, method: 'DELETE', params, body });
  expect(
    await db.sheet.findUniqueOrThrow({ where: params, include: { items: true } }),
  ).toMatchObject({
    title: 'Left arm',
    items: [{ designId: design.id }],
  });
});
