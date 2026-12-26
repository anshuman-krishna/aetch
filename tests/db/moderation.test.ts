import { PATCH as change } from '@/app/api/admin/people/[id]/route';
import { POST as decide } from '@/app/api/admin/verdicts/route';
import { POST as report } from '@/app/api/reports/route';
import { db } from '@/server/db';
import { readLog, waitingReports } from '@/server/moderation';
import { keepPicture } from '@/server/pictures';
import { load } from '@/server/storage';
import { letters } from './letters';
import { aPicture, ownFolder } from './uploads';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

ownFolder();
beforeEach(async () => void (await letters()));

const anAdmin = async (data = {}) => {
  const user = await aPerson({ name: 'Desk', isAdmin: true, totpEnabledAt: new Date(), ...data });
  return { ...user, as: await signedIn(user, { twoFactorAt: new Date() }) };
};

let n = 0;
async function anArtist(name = 'Ink') {
  const slug = `ink-${++n}`;
  const user = await aPerson({
    name,
    artist: { create: { name, slug, timeZone: 'UTC', currency: 'EUR' } },
  });
  return { ...user, artist: await db.artist.findUniqueOrThrow({ where: { userId: user.id } }) };
}

const aPost = (authorId: string, data = {}) =>
  db.post.create({ data: { authorId, caption: 'buy watches', ...data } });

const say = async (target: string, id: string, reason = 'this is not a tattoo', who?: string) =>
  call(report, { as: who ?? (await signedIn(await aPerson())), body: { target, id, reason } });

const verdict = (as: string, target: string, id: string, what: string, note?: string) =>
  call(decide, { as, body: { target, id, verdict: what, note } });

const aBooking = (artistId: string, clientId: string, days: number, data = {}) => {
  const startsAt = new Date(Date.now() + days * 86_400_000);
  return db.booking.create({
    data: {
      artistId,
      clientId,
      clientName: 'Client',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3_600_000),
      timeZone: 'UTC',
      holdUntil: startsAt,
      idea: '',
      currency: 'EUR',
      status: 'CONFIRMED',
      ...data,
    },
  });
};

test('the desk is for admins with two-factor, and nobody else learns that it is there', async () => {
  const person = await aPerson();
  const ask = (as?: string) =>
    Promise.all([
      call(decide, { as, body: { target: 'PERSON', id: person.id, verdict: 'SUSPEND' } }),
      call(change, { as, method: 'PATCH', params: { id: person.id }, body: { suspended: true } }),
    ]);
  const statuses = async (as?: string) => (await ask(as)).map(({ status }) => status);
  expect(await statuses()).toEqual([401, 401]);
  expect(await statuses(await signedIn(await aPerson()))).toEqual([404, 404]);
  const bare = await aPerson({ isAdmin: true });
  expect(await statuses(await signedIn(bare))).toEqual([403, 403]);
  expect((await db.user.findUniqueOrThrow({ where: { id: person.id } })).suspendedAt).toBeNull();
});

test('a report is about something real of somebody else, and counts once per person', async () => {
  const author = await aPerson({ name: 'Bo' });
  const { id } = await aPost(author.id);
  const as = await signedIn(await aPerson({ name: 'Ada' }));
  expect((await say('POST', id, 'spam', as)).status).toBe(204);
  expect((await say('POST', id, 'spam again', as)).status).toBe(204);
  expect((await say('POST', id, 'stolen picture')).status).toBe(204);
  const waiting = (await waitingReports()).filter((one) => one.id === id);
  expect(waiting).toMatchObject([
    { said: [{ reason: 'spam', reporter: { name: 'Ada' } }, { reason: 'stolen picture' }] },
  ]);
  expect(waiting[0].thing).toMatchObject({ what: 'a post', owner: { name: 'Bo' } });

  expect((await say('POST', id, 'my own', await signedIn(author))).status).toBe(400);
  expect((await say('POST', 'cnothingthere0000000000000')).status).toBe(404);
  expect((await say('BOOKING', id)).status).toBe(400);
  expect((await say('POST', id, ' ')).status).toBe(400);
});

test('left as it is: the reports are closed and the log says who looked', async () => {
  const admin = await anAdmin({ name: 'Ida' });
  const author = await aPerson({ name: 'Bo' });
  const { id } = await aPost(author.id);
  await say('POST', id);
  expect((await verdict(admin.as, 'POST', id, 'LEAVE', 'it is a tattoo')).status).toBe(204);
  expect(await db.post.count({ where: { id } })).toBe(1);
  expect(await db.report.findFirst({ where: { targetId: id } })).toMatchObject({
    status: 'DISMISSED',
    closedAt: expect.any(Date),
  });
  const { entries } = await readLog({ q: 'ida', page: 1 });
  expect(entries).toMatchObject([
    { action: 'left up', target: 'a post by Bo', note: 'it is a tattoo' },
  ]);
  expect((await waitingReports()).some((one) => one.id === id)).toBe(false);
});

test('taken down: gone with its picture, and whoever put it up hears why', async () => {
  const admin = await anAdmin();
  const author = await aPerson({ name: 'Bo' });
  const { key } = await keepPicture('posts', await aPicture());
  const { id } = await aPost(author.id, { imageKey: key });
  await say('POST', id);
  expect((await verdict(admin.as, 'POST', id, 'REMOVE', 'Not yours to show.')).status).toBe(204);
  expect(await db.post.count({ where: { id } })).toBe(0);
  expect(await load(`${key}/thumb.webp`)).toBeNull();
  expect(await db.report.findFirst({ where: { targetId: id } })).toMatchObject({ status: 'ACTED' });
  expect(await db.notification.findMany({ where: { userId: author.id } })).toMatchObject([
    { kind: 'HOUSE', text: 'We took down a post: Not yours to show.' },
  ]);

  // whoever comes second finds it gone, and can only put the report away
  await db.report.updateMany({ where: { targetId: id }, data: { status: 'OPEN' } });
  expect((await verdict(admin.as, 'POST', id, 'REMOVE')).status).toBe(404);
  expect((await verdict(admin.as, 'POST', id, 'LEAVE')).status).toBe(204);
});

test('a comment is counted out, a drawing goes, a person cannot be taken down', async () => {
  const admin = await anAdmin();
  const { id: owner, artist } = await anArtist();
  const post = await aPost(owner, { commentCount: 2 });
  const comment = await db.comment.create({
    data: { postId: post.id, authorId: owner, body: 'x' },
  });
  expect((await verdict(admin.as, 'COMMENT', comment.id, 'REMOVE')).status).toBe(204);
  expect(await db.post.findUnique({ where: { id: post.id } })).toMatchObject({ commentCount: 1 });

  const design = await db.design.create({
    data: {
      artistId: artist.id,
      title: 'Stolen',
      slug: `stolen-${owner}`,
      imageKey: 'designs/none',
      width: 1,
      height: 1,
    },
  });
  expect((await verdict(admin.as, 'DESIGN', design.id, 'REMOVE')).status).toBe(204);
  expect(await db.design.count({ where: { id: design.id } })).toBe(0);
  expect((await verdict(admin.as, 'PERSON', owner, 'REMOVE')).status).toBe(400);
});

test('out: signed out everywhere, and everybody who counted on them is told', async () => {
  const admin = await anAdmin();
  const [mika, other] = [await anArtist('Mika'), await anArtist('Other')];
  const client = await aPerson({ name: 'Client' });
  const as = await signedIn(mika);
  const ahead = await aBooking(mika.artist.id, client.id, 5);
  const asClient = await aBooking(other.artist.id, mika.id, 6, { status: 'REQUESTED' });
  const past = await aBooking(mika.artist.id, client.id, -5);
  const theirs = await aBooking(other.artist.id, client.id, 8);
  const { id } = await aPost(mika.id);
  await say('POST', id);

  expect((await verdict(admin.as, 'POST', id, 'SUSPEND', 'third time')).status).toBe(204);
  expect(await db.post.count({ where: { id } })).toBe(0);
  expect((await call(report, { as, body: {} })).status).toBe(401);
  const statusOf = async (booking: { id: string }) =>
    (await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status;
  expect(await Promise.all([ahead, asClient, past, theirs].map(statusOf))).toEqual([
    'CANCELLED',
    'CANCELLED',
    'CONFIRMED',
    'CONFIRMED',
  ]);
  const told = await db.notification.findMany({
    where: { userId: { in: [client.id, other.id] } },
    orderBy: { text: 'asc' },
  });
  expect(told.map(({ text }) => text)).toEqual([
    expect.stringMatching(/^Client is not here any more/),
    expect.stringMatching(/^Mika is not here any more/),
  ]);
  expect((await letters()).map(({ to }) => to).sort()).toEqual([client.email, other.email].sort());
  const log = await db.auditEntry.findMany({ where: { targetId: { in: [id, mika.id] } } });
  expect(log.map(({ action }) => action).sort()).toEqual(['suspended', 'took down']);

  const back = await call(change, {
    as: admin.as,
    method: 'PATCH',
    params: { id: mika.id },
    body: { suspended: false },
  });
  expect(back.status).toBe(204);
  expect((await db.user.findUniqueOrThrow({ where: { id: mika.id } })).suspendedAt).toBeNull();
});

test('admins are safe from each other, and only what changes is written down', async () => {
  const admin = await anAdmin();
  const second = await anAdmin();
  expect((await verdict(admin.as, 'PERSON', second.id, 'SUSPEND')).status).toBe(409);

  const { id, artist } = await anArtist('Nela');
  const save = (body: object) =>
    call(change, { as: admin.as, method: 'PATCH', params: { id }, body });
  await save({ suspended: false, artist: false });
  await save({ suspended: false, artist: true, note: 'saw the licence' });
  await save({ suspended: false, artist: true });
  expect(await db.artist.findUnique({ where: { id: artist.id } })).toMatchObject({
    verified: true,
  });
  expect((await readLog({ q: 'nela', page: 1 })).entries).toMatchObject([
    { action: 'vouched for', target: 'Nela', note: 'saw the licence' },
  ]);
  expect((await save({ shop: true })).status).toBe(404);
});
