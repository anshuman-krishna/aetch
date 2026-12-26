import { DELETE as takeDown, PUT as change } from '@/app/api/admin/events/[id]/route';
import { POST as add } from '@/app/api/admin/events/route';
import { PUT as answer } from '@/app/api/events/[slug]/answer/route';
import { GET as calendarFile } from '@/app/api/events/[slug]/calendar/route';
import { db } from '@/server/db';
import { eventAt, eventsList } from '@/server/events';
import { aPerson, call, signedIn } from './world';

const HOUR = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR);

let count = 0;
const anEvent = (from = 48, to = 96) =>
  db.event.create({
    data: {
      name: `Inkfest ${++count}`,
      slug: `inkfest-${count}`,
      city: 'Porto',
      country: 'Portugal',
      timeZone: 'Europe/Lisbon',
      startsAt: inHours(from),
      endsAt: inHours(to),
    },
  });
const say = (as: string, slug: string, value: string | null) =>
  call(answer, { as, method: 'PUT', params: { slug }, body: { answer: value } });

const fields = {
  name: 'Tinta Norte',
  city: 'Porto',
  country: 'Portugal',
  timeZone: 'Europe/Lisbon',
  startsOn: '2031-03-28',
  opens: '12:00',
  endsOn: '2031-03-30',
  closes: '20:00',
};

test('one answer each, changed as often as they like, and people who left do not count', async () => {
  const { slug } = await anEvent();
  const [a, b] = [await aPerson(), await aPerson()];
  const [asA, asB] = [await signedIn(a), await signedIn(b)];
  await Promise.all([say(asA, slug, 'GOING'), say(asA, slug, 'GOING'), say(asB, slug, 'GOING')]);
  expect(await eventAt(slug, a.id)).toMatchObject({ going: 2, interested: 0, mine: 'GOING' });
  await say(asA, slug, 'INTERESTED');
  expect(await eventAt(slug, a.id)).toMatchObject({ going: 1, interested: 1, mine: 'INTERESTED' });
  await say(asA, slug, null);
  await db.user.update({ where: { id: b.id }, data: { suspendedAt: new Date() } });
  expect(await eventAt(slug, a.id)).toMatchObject({ going: 0, interested: 0, mine: null });
});

test('artists who go are named, everybody else is only counted', async () => {
  const { slug } = await anEvent();
  const artist = { create: { name: 'Needle', slug: 'needle', timeZone: 'UTC', currency: 'EUR' } };
  const people = [await aPerson({ artist }), await aPerson({ name: 'Quiet Visitor' })];
  for (const one of people) await say(await signedIn(one), slug, 'GOING');
  const event = await eventAt(slug);
  expect(event).toMatchObject({ going: 2, artists: [{ slug: 'needle', name: 'Needle' }] });
  expect(JSON.stringify(event)).not.toContain('Quiet Visitor');
});

test('nobody says they are going to something that is over or not there', async () => {
  const as = await signedIn(await aPerson());
  const { slug } = await anEvent(-96, -48);
  expect((await say(as, slug, 'GOING')).status).toBe(409);
  expect((await say(as, 'nothing-here', 'GOING')).status).toBe(404);
  expect((await say(as, slug, 'PERHAPS')).status).toBe(400);
});

test('the list has what is coming first and what is over apart', async () => {
  await db.event.deleteMany();
  const [late, soon, over] = [
    await anEvent(200, 220),
    await anEvent(20, 40),
    await anEvent(-9, -5),
  ];
  const names = async (which: boolean) =>
    (await eventsList(which, 1)).events.map(({ name }) => name);
  expect(await names(false)).toEqual([soon.name, late.name]);
  expect(await names(true)).toEqual([over.name]);
});

test('only an admin with a second step puts them up, on the clock of the place', async () => {
  const boss = await aPerson({ isAdmin: true, totpEnabledAt: new Date() });
  const as = await signedIn(boss, { twoFactorAt: new Date() });
  const visitor = await signedIn(await aPerson());
  expect((await call(add, { as: visitor, body: fields })).status).toBe(404);
  expect((await call(add, { as, body: { ...fields, endsOn: '2031-03-27' } })).status).toBe(400);

  const { status, body } = await call(add, { as, body: fields });
  expect([status, body.next]).toEqual([200, '/events/tinta-norte-2031']);
  const event = await db.event.findFirstOrThrow({ where: { slug: 'tinta-norte-2031' } });
  // the clocks go forward in the night to the last day
  expect(event.startsAt.toISOString()).toBe('2031-03-28T12:00:00.000Z');
  expect(event.endsAt.toISOString()).toBe('2031-03-30T19:00:00.000Z');

  const params = { id: event.id };
  const later = { ...fields, closes: '22:00' };
  expect((await call(change, { as: visitor, method: 'PUT', params, body: later })).status).toBe(
    404,
  );
  expect((await call(change, { as, method: 'PUT', params, body: later })).status).toBe(200);
  expect(await db.event.findUnique({ where: params })).toMatchObject({
    slug: 'tinta-norte-2031',
    endsAt: new Date('2031-03-30T21:00:00Z'),
  });
  expect((await call(takeDown, { as: visitor, method: 'DELETE', params })).status).toBe(404);
  expect((await call(takeDown, { as, method: 'DELETE', params })).status).toBe(200);
  expect((await call(takeDown, { as, method: 'DELETE', params })).status).toBe(404);
  const log = await db.auditEntry.findMany({
    where: { actorId: boss.id },
    orderBy: { createdAt: 'asc' },
  });
  expect(log.map(({ action }) => action)).toEqual(['announced', 'changed', 'took down']);
});

test('anybody can put one in their calendar', async () => {
  const { slug, startsAt } = await anEvent();
  const { status, body } = await call(calendarFile, { params: { slug } });
  expect(status).toBe(200);
  expect(body).toContain(`DTSTART:${startsAt.toISOString().replace(/[-:]|\.\d{3}/g, '')}`);
  expect(body).toContain('LOCATION:Porto\\, Portugal');
  expect((await call(calendarFile, { params: { slug: 'nope' } })).status).toBe(404);
});
