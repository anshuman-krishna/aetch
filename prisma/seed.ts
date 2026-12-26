import { parseArgs } from 'node:util';
import type { Attendance, Placement } from '@prisma/client';
import sharp from 'sharp';
import { drawings, type DrawingName } from '../src/flash-art';
import { random, toSvg } from '../src/flash-art/kit';
import { addDays, dayIn, instantOf, MINUTE, weekdayOf } from '../src/lib/clock';
import { sayWhen } from '../src/lib/dates';
import { slugify } from '../src/lib/slug';
import { planFor } from '../src/server/bookings';
import { db } from '../src/server/db';
import { addEvent } from '../src/server/events';
import { keepPicture } from '../src/server/pictures';
import { bookings } from './seed/bookings';
import { designs } from './seed/designs';
import { events } from './seed/events';
import { finished, photograph } from './seed/finished';
import { artists, clients, shops } from './seed/people';
import { posts } from './seed/posts';
import { threads } from './seed/threads';

const DAY = 86_400_000;
// the same world every time, counted back from today
const next = random(1897);
const now = Date.now();
const ago = (days: number) => new Date(now - days * DAY);
const some = <T>(list: readonly T[], share: number) => list.filter(() => next() < share);

const idOf = new Map<string, string>();
const mailOf = (username: string) => `${username}@aetch.test`;

async function people() {
  for (const { isAdmin, ...client } of clients as ((typeof clients)[number] & {
    isAdmin?: boolean;
  })[]) {
    const { id } = await db.user.create({
      data: {
        ...client,
        isAdmin,
        email: mailOf(client.username),
        emailVerified: ago(90),
        createdAt: ago(120 - idOf.size * 7),
        // admins need a second step. the secret is not a real one, so this account can only be
        // used through the development sign-in
        ...(isAdmin && { totpEnabledAt: ago(90), totpSecret: 'seeded' }),
      },
    });
    idOf.set(client.username, id);
  }
  for (const { username, ...artist } of artists) {
    const { id } = await db.user.create({
      data: {
        username,
        name: artist.name,
        email: mailOf(username),
        emailVerified: ago(200),
        createdAt: ago(200 - idOf.size * 5),
        artist: { create: { ...artist, slug: slugify(artist.name), createdAt: ago(200) } },
      },
      include: { artist: true },
    });
    idOf.set(username, id);
  }
}

const artistId = async (username: string) =>
  (await db.artist.findUniqueOrThrow({ where: { userId: idOf.get(username) } })).id;

async function studios() {
  for (const { owner, team, ...shop } of shops)
    await db.shop.create({
      data: {
        ...shop,
        slug: slugify(shop.name),
        ownerId: idOf.get(owner)!,
        members: {
          create: await Promise.all(
            team.map(async ([username, role, accepted]) => ({
              artistId: await artistId(username),
              role,
              acceptedAt: accepted === false ? null : ago(100),
            })),
          ),
        },
      },
    });
}

const printOf = (drawing: DrawingName) =>
  sharp(Buffer.from(toSvg(drawings[drawing](), '#ffffff')))
    .resize({ width: 1600, height: 1600, fit: 'inside' })
    .png()
    .toBuffer();

/** Hangs one drawing of every artist after another, so the newest row is not all by one person. */
async function wall() {
  const longest = Math.max(...Object.values(designs).map((list) => list.length));
  const inTurn = Array.from({ length: longest }, (_, i) =>
    Object.entries(designs).flatMap(([username, list]) =>
      list[i] ? [{ username, ...list[i] }] : [],
    ),
  ).flat();

  for (const [i, { username, drawing, ...design }] of inTurn.entries()) {
    const { key, width, height } = await keepPicture('designs', await printOf(drawing));
    await db.design.create({
      data: {
        ...design,
        slug: slugify(design.title),
        imageKey: key,
        width,
        height,
        artistId: await artistId(username),
        createdAt: ago((inTurn.length - i) * 2.6),
      },
    });
    if ((i + 1) % 5 === 0) console.log(`  hung ${i + 1} of ${inTurn.length} drawings`);
  }
}

/** Photos of finished tattoos, made with the same maths as the try-on. */
async function finishedWork() {
  for (const [username, pieces] of Object.entries(finished))
    for (const piece of pieces) {
      const { picture, flash } = await photograph(username, piece);
      const { key, width, height } = await keepPicture('designs', picture);
      await db.design.create({
        data: {
          kind: 'WORK',
          title: piece.title,
          slug: slugify(piece.title),
          notes: piece.notes,
          styles: flash.styles,
          palette: flash.palette,
          detail: flash.detail,
          placement: { arm: 'FOREARM', leg: 'CALF', back: 'BACK' }[piece.shape] as Placement,
          imageKey: key,
          width,
          height,
          artistId: await artistId(username),
          createdAt: ago(2 + next() * 60),
        },
      });
    }
}

async function interest() {
  const hung = await db.design.findMany({ include: { artist: true } });
  for (const design of hung) {
    const liked = 0.15 + next() * 0.6;
    const fans = some([...idOf], liked).filter(([, id]) => id !== design.artist.userId);
    await db.pin.createMany({
      data: fans.map(([, userId]) => ({
        userId,
        designId: design.id,
        createdAt: ago(next() * 40),
      })),
    });
    await db.design.update({ where: { id: design.id }, data: { pinCount: fans.length } });
    await db.designDay.createMany({
      data: Array.from({ length: 30 }, (_, back) => {
        const views = Math.floor(next() * 26 * liked * (1.4 - back / 40));
        return {
          designId: design.id,
          day: ago(back),
          views,
          tryOns: Math.floor(views * next() * 0.4),
        };
      }),
    });
  }
  const pick = (titles: string[]) => ({
    create: hung.filter(({ title }) => titles.includes(title)).map(({ id }) => ({ designId: id })),
  });
  await db.sheet.create({
    data: {
      ownerId: idOf.get('noor')!,
      title: 'Left arm, someday',
      slug: 'left-arm-someday',
      note: 'Small ones first. Nothing below the wrist yet.',
      isPublic: true,
      items: pick([
        "The neighbour's bee",
        'Olive branch',
        'Moon and olive',
        'Ringed planet',
        'Drifting',
      ]),
    },
  });
}

/** Appointments before and after today, all of them on days the artists really work. */
async function appointments() {
  for (const { client, artist: username, design: title, day, after = 0, ...rest } of bookings) {
    const { review, note, status, ...facts } = rest;
    const artist = await db.artist.findUniqueOrThrow({
      where: { userId: idOf.get(username) },
      include: { hours: true, memberships: { where: { acceptedAt: { not: null } } } },
    });
    const design = title
      ? await db.design.findFirstOrThrow({ where: { title, artistId: artist.id } })
      : null;
    const plan = await planFor(artist, { ...facts, design: design?.id });

    let date = dayIn(new Date(), artist.timeZone);
    let opens = 0;
    for (let left = Math.abs(day); left > 0;) {
      date = addDays(date, Math.sign(day));
      const hours = artist.hours.find(({ weekday }) => weekday === weekdayOf(date));
      if (!hours) continue;
      opens = hours.opens;
      left--;
    }
    const startsAt = instantOf(date, opens + after * 60, artist.timeZone);
    // whoever has not been answered asked yesterday, so the time is still held for them
    const asked = new Date(
      status === 'REQUESTED' ? now - DAY : Math.min(now - 2 * DAY, startsAt.getTime() - 9 * DAY),
    );
    const answered = new Date(Math.min(now, asked.getTime() + (3 + next() * 20) * 60 * MINUTE));
    const finishedAt = new Date(startsAt.getTime() + (plan.minutes + 20) * MINUTE);
    const steps = [
      ...(status === 'REQUESTED' ? [] : [status === 'COMPLETED' ? 'CONFIRMED' : status]),
      ...(status === 'COMPLETED' ? [status] : []),
    ] as const;
    const name = clients.find((person) => person.username === client)!.name;
    const { id } = await db.booking.create({
      data: {
        ...facts,
        status,
        startsAt,
        endsAt: new Date(startsAt.getTime() + plan.minutes * MINUTE),
        timeZone: artist.timeZone,
        createdAt: asked,
        holdUntil: new Date(asked.getTime() + 3 * DAY),
        clientId: idOf.get(client)!,
        clientName: name,
        artistId: artist.id,
        shopId: artist.memberships[0]?.shopId,
        designId: design?.id,
        claimsDesign: design?.oneOff,
        palette: plan.palette,
        sittings: plan.sittings,
        estimateLow: plan.low,
        estimateHigh: plan.high,
        currency: artist.currency,
        events: {
          create: [
            { status: 'REQUESTED', by: 'client', createdAt: asked },
            ...steps.map((step, i) => ({
              status: step,
              by: 'artist',
              note: i ? null : note,
              createdAt: step === 'COMPLETED' ? finishedAt : answered,
            })),
          ],
        },
        ...(review && {
          review: {
            create: {
              ...review,
              artistId: artist.id,
              authorId: idOf.get(client)!,
              createdAt: new Date(finishedAt.getTime() + 4 * DAY),
            },
          },
        }),
      },
    });

    // what the bell says about it. whatever has been answered has been seen
    const when = sayWhen(startsAt, artist.timeZone);
    const about = { kind: 'BOOKING', href: `/bookings/${id}` } as const;
    await db.notification.create({
      data: {
        ...about,
        userId: artist.userId,
        fromId: idOf.get(client)!,
        text: `${name} asks for ${when}`,
        createdAt: asked,
        readAt: status === 'REQUESTED' ? null : answered,
      },
    });
    const said = { CONFIRMED: 'said yes to', DECLINED: 'said no to' }[status as string];
    if (said)
      await db.notification.create({
        data: {
          ...about,
          userId: idOf.get(client)!,
          fromId: artist.userId,
          text: `${artist.name} ${said} ${when}`,
          createdAt: answered,
        },
      });
  }
}

async function conversations() {
  for (const { between, said, waiting } of threads) {
    const at = (hours: number) => ago(hours / 24);
    const last = at(said.at(-1)![1]);
    await db.conversation.create({
      data: {
        pair: between
          .map((username) => idOf.get(username)!)
          .sort()
          .join(' '),
        lastMessageAt: last,
        members: {
          create: between.map((username) => ({
            userId: idOf.get(username)!,
            lastReadAt:
              username === waiting ? at(said.findLast(([who]) => who === username)![1]) : last,
          })),
        },
        messages: {
          create: said.map(([who, hours, body]) => ({
            senderId: idOf.get(who)!,
            body,
            createdAt: at(hours),
          })),
        },
      },
    });
  }
}

const names = new Map([...clients, ...artists].map(({ username, name }) => [username, name]));

/** What people put up on the wall, and what the others had to say about it. */
async function talk() {
  for (const {
    author,
    days,
    tags,
    design: title,
    photo,
    alt,
    link,
    comments = [],
    ...post
  } of posts) {
    const [owner, flash] =
      Object.entries(designs)
        .map(([username, list]) => [username, list.find((one) => one.title === title)] as const)
        .find(([, one]) => one) ?? [];
    const drawn = flash && (await db.design.findFirstOrThrow({ where: { title, kind: 'FLASH' } }));
    const picture =
      owner && photo
        ? (await photograph(owner, { ...photo, of: title!, title: title! })).picture
        : flash && (await printOf(flash.drawing));
    const kept = picture && (await keepPicture('posts', picture));
    const fans = some([...idOf], 0.15 + next() * 0.5).filter(([username]) => username !== author);
    const said = comments.map(([who, body], i) => ({ who, body, at: ago(days - (i + 1) * 0.3) }));
    if (link) await db.linkPreview.createMany({ data: link, skipDuplicates: true });
    const { id } = await db.post.create({
      data: {
        ...post,
        tags,
        authorId: idOf.get(author)!,
        createdAt: ago(days),
        designId: drawn?.id,
        imageKey: kept?.key,
        imageWidth: kept?.width,
        imageHeight: kept?.height,
        imageAlt: alt,
        linkUrl: link?.url,
        likeCount: fans.length,
        likes: { create: fans.map(([, userId]) => ({ userId })) },
        commentCount: said.length,
        comments: {
          create: said.map(({ who, body, at }) => ({
            authorId: idOf.get(who)!,
            body,
            createdAt: at,
          })),
        },
      },
    });
    await db.notification.createMany({
      data: said
        .filter(({ who }) => who !== author)
        .map(({ who, body, at }) => ({
          userId: idOf.get(author)!,
          fromId: idOf.get(who)!,
          kind: 'COMMENT',
          text: `${names.get(who)} on your post: ${body}`,
          href: `/wall/${id}`,
          createdAt: at,
          readAt: days > 6 ? at : null,
        })),
    });
  }

  const drawsHere = new Set(artists.map(({ username }) => username));
  await db.follow.createMany({
    data: [...idOf].flatMap(([username, followerId]) =>
      [...idOf]
        .filter(([other]) => other !== username && next() < (drawsHere.has(other) ? 0.5 : 0.2))
        .map(([, followingId]) => ({ followerId, followingId })),
    ),
  });
}

/** Who has been checked, and one thing somebody would like to have looked at. */
async function desk() {
  const actor = { actorId: idOf.get('ida')!, actorName: names.get('ida')! };
  const checked = { where: { verified: true }, select: { id: true, name: true } } as const;
  const pages = [...(await db.shop.findMany(checked)), ...(await db.artist.findMany(checked))];
  await db.auditEntry.createMany({
    data: pages.map(({ id, name }, i) => ({
      ...actor,
      action: 'vouched for',
      target: name,
      targetId: id,
      createdAt: ago(80 - i * 5),
    })),
  });
  const { id } = await db.design.findFirstOrThrow({
    where: { title: 'Ringed planet', kind: 'FLASH' },
  });
  await db.report.create({
    data: {
      reporterId: idOf.get('kiran')!,
      target: 'DESIGN',
      targetId: id,
      reason:
        'I am fairly sure I have seen this one on another wall, dots and all. Can you ask him?',
      createdAt: ago(0.4),
    },
  });
}

async function gather() {
  for (const { inDays, days, opens, closes, going, perhaps = [], ...event } of events) {
    const first = addDays(dayIn(new Date(), event.timeZone), inDays);
    const { slug } = await addEvent({
      ...event,
      startsAt: instantOf(first, opens * 60, event.timeZone),
      endsAt: instantOf(addDays(first, days - 1), closes * 60, event.timeZone),
    });
    const { id: eventId } = await db.event.findUniqueOrThrow({ where: { slug } });
    const guests = (names: string[], answer: Attendance) =>
      names.map((username) => ({ eventId, userId: idOf.get(username)!, answer }));
    await db.eventGuest.createMany({
      data: [...guests(going, 'GOING'), ...guests(perhaps, 'INTERESTED')],
    });
  }
}

async function seed() {
  const { values } = parseArgs({ options: { force: { type: 'boolean' } }, strict: false });
  if (process.env.NODE_ENV === 'production' && !values.force)
    throw new Error('this fills the database with made-up people. add --force if you mean it');
  if (await db.user.count()) {
    console.log(
      'there are people in this database already, leaving it alone. `npm run db:reset` starts over',
    );
    return;
  }
  await people();
  await studios();
  await wall();
  await finishedWork();
  await interest();
  await appointments();
  await conversations();
  await talk();
  await gather();
  await desk();
  console.log(
    `  ${idOf.size} people, ${shops.length} shops. sign in as any of them at /sign-in/dev`,
  );
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
