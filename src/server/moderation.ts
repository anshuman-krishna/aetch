import type { Prisma, ReportTarget } from '@prisma/client';
import { nameOf } from '@/lib/people';
import { callOff } from './bookings';
import { containing, db, type Tx } from './db';
import { post } from './letters';
import { notify } from './notices';
import { dropPicture } from './pictures';
import { removeComment } from './posts';
import { HttpError, notFound } from './route';
import type { Me } from './session';

const owner = {
  id: true,
  name: true,
  username: true,
  isAdmin: true,
  suspendedAt: true,
} satisfies Prisma.UserSelect;

type Owner = Prisma.UserGetPayload<{ select: typeof owner }>;

interface Thing {
  /** what to call it in a sentence */
  what: string;
  href: string;
  text: string | null;
  imageKey: string | null;
  owner: Owner;
  /** people are not taken down, they are suspended */
  remove?: (tx: Tx) => Promise<unknown>;
}

/** Whatever a report is about, or null once it is gone. */
const things: Record<ReportTarget, (id: string) => Promise<Thing | null>> = {
  DESIGN: async (id) => {
    const design = await db.design.findUnique({
      where: { id },
      select: {
        title: true,
        slug: true,
        notes: true,
        imageKey: true,
        artist: { select: { user: { select: owner } } },
      },
    });
    return (
      design && {
        what: `the drawing “${design.title}”`,
        href: `/flash/${design.slug}`,
        text: design.notes,
        imageKey: design.imageKey,
        owner: design.artist.user,
        remove: (tx) => tx.design.delete({ where: { id } }),
      }
    );
  },
  POST: async (id) => {
    const post = await db.post.findUnique({
      where: { id },
      select: { caption: true, imageKey: true, author: { select: owner } },
    });
    return (
      post && {
        what: 'a post',
        href: `/wall/${id}`,
        text: post.caption,
        imageKey: post.imageKey,
        owner: post.author,
        remove: (tx) => tx.post.delete({ where: { id } }),
      }
    );
  },
  COMMENT: async (id) => {
    const comment = await db.comment.findUnique({
      where: { id },
      select: { body: true, postId: true, author: { select: owner } },
    });
    return (
      comment && {
        what: 'a comment',
        href: `/wall/${comment.postId}`,
        text: comment.body,
        imageKey: null,
        owner: comment.author,
        remove: (tx) => removeComment(tx, id, comment.postId),
      }
    );
  },
  PERSON: async (id) => {
    const person = await db.user.findUnique({
      where: { id },
      select: { ...owner, bio: true, image: true },
    });
    return (
      person && {
        what: nameOf(person),
        href: `/people/${person.username}`,
        text: person.bio,
        imageKey: person.image,
        owner: person,
      }
    );
  },
};

export async function report(
  me: Me,
  { target, id, reason }: { target: ReportTarget; id: string; reason: string },
) {
  const thing = await things[target](id);
  if (!thing) throw notFound('that');
  if (thing.owner.id === me.id) throw new HttpError(400, 'that is your own');
  // saying it twice does not make it two
  const said = { reporterId: me.id, target, targetId: id, status: 'OPEN' } as const;
  if (!(await db.report.count({ where: said })))
    await db.report.create({ data: { ...said, reason } });
}

/** What is waiting for somebody to look at it, everything said about one thing together. */
export async function waitingReports() {
  const reports = await db.report.findMany({
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'asc' },
    take: 200,
    include: { reporter: { select: { name: true, username: true } } },
  });
  const about = Map.groupBy(reports, ({ target, targetId }) => `${target} ${targetId}`);
  return Promise.all(
    [...about.values()].map(async (said) => {
      const [{ target, targetId: id }] = said;
      return { target, id, said, thing: await things[target](id) };
    }),
  );
}

/** What the log can say somebody did. The rest of the sentence is what or whom they did it to. */
export const actions = [
  'took down',
  'left up',
  'suspended',
  'let back in',
  'vouched for',
  'stopped vouching for',
  'announced',
  'changed',
] as const;

/** Who did what to whom. Names are kept as they were, so the log still reads when somebody has left. */
export const record = (
  me: Me,
  action: (typeof actions)[number],
  about: { target: string; targetId: string; note?: string | null },
  tx: Pick<Tx, 'auditEntry'> = db,
) => tx.auditEntry.create({ data: { actorId: me.id, actorName: nameOf(me), action, ...about } });

const close = (tx: Tx, target: ReportTarget, targetId: string, status: 'ACTED' | 'DISMISSED') =>
  tx.report.updateMany({
    where: { target, targetId, status: 'OPEN' },
    data: { status, closedAt: new Date() },
  });

/** Closes an account: signed out everywhere, off every page, and nobody left waiting for them. */
async function suspend(tx: Tx, me: Me, them: Owner, note?: string | null) {
  if (them.isAdmin) throw new HttpError(409, 'admins cannot be suspended from here');
  const { count } = await tx.user.updateMany({
    where: { id: them.id, suspendedAt: null },
    data: { suspendedAt: new Date() },
  });
  if (!count) return [];
  await tx.session.deleteMany({ where: { userId: them.id } });
  await close(tx, 'PERSON', them.id, 'ACTED');
  await record(me, 'suspended', { target: nameOf(them), targetId: them.id, note }, tx);
  return callOff(tx, them.id);
}

export const verdicts = ['LEAVE', 'REMOVE', 'SUSPEND'] as const;

/** Ends a report. Suspending somebody also takes down what they were reported for. */
export async function decide(
  me: Me,
  {
    target,
    id,
    verdict,
    note,
  }: {
    target: ReportTarget;
    id: string;
    verdict: (typeof verdicts)[number];
    note?: string | null;
  },
) {
  const thing = await things[target](id);
  // reports about something that is gone can still be put away
  if (!thing && verdict !== 'LEAVE') throw notFound('that');
  if (thing && !thing.remove && verdict === 'REMOVE')
    throw new HttpError(400, 'people cannot be taken down, only suspended');
  const what = thing ? `${thing.what} by ${nameOf(thing.owner)}` : 'something that is gone';

  const letters = await db.$transaction(async (tx) => {
    if (verdict !== 'LEAVE' && thing?.remove) {
      await thing.remove(tx);
      await record(me, 'took down', { target: what, targetId: id, note }, tx);
      const why = note ? `: ${note}` : '';
      await notify(
        thing.owner.id,
        { kind: 'HOUSE', text: `We took down ${thing.what}${why}`, href: '/notices', from: null },
        tx,
      );
    }
    if (verdict === 'LEAVE') await record(me, 'left up', { target: what, targetId: id, note }, tx);
    await close(tx, target, id, verdict === 'LEAVE' ? 'DISMISSED' : 'ACTED');
    return verdict === 'SUSPEND' ? suspend(tx, me, thing!.owner, note) : [];
  });
  post(letters);
  if (verdict !== 'LEAVE' && thing?.remove) await dropPicture(thing.imageKey);
}

/** What an admin can change about somebody from their page. */
export async function changePerson(
  me: Me,
  id: string,
  change: { suspended?: boolean; artist?: boolean; shop?: boolean; note?: string | null },
) {
  const them = await db.user.findUnique({
    where: { id },
    select: {
      ...owner,
      artist: { select: { id: true, name: true, verified: true } },
      shop: { select: { id: true, name: true, verified: true } },
    },
  });
  if (!them) throw notFound('that person');
  const { note } = change;

  const letters = await db.$transaction(async (tx) => {
    for (const kind of ['artist', 'shop'] as const) {
      const [verified, page] = [change[kind], them[kind]];
      if (verified === undefined || verified === page?.verified) continue;
      if (!page) throw notFound(`their ${kind} page`);
      const data = { where: { id: page.id }, data: { verified } };
      await (kind === 'artist' ? tx.artist.update(data) : tx.shop.update(data));
      const about = { target: page.name, targetId: page.id, note };
      await record(me, verified ? 'vouched for' : 'stopped vouching for', about, tx);
    }
    if (change.suspended) return suspend(tx, me, them, note);
    if (change.suspended === false && them.suspendedAt) {
      await tx.user.update({ where: { id }, data: { suspendedAt: null } });
      await record(me, 'let back in', { target: nameOf(them), targetId: id, note }, tx);
    }
    return [];
  });
  post(letters);
}

/** The latest people first, or whoever goes by what was asked for. */
export const findPeople = (q?: string) =>
  db.user.findMany({
    where: q
      ? { OR: [{ name: containing(q) }, { username: containing(q) }, { email: containing(q) }] }
      : undefined,
    orderBy: { createdAt: 'desc' },
    take: 60,
    select: {
      ...owner,
      email: true,
      image: true,
      createdAt: true,
      artist: { select: { verified: true } },
      shop: { select: { name: true, verified: true } },
    },
  });

export const PER_PAGE = 50;

export async function readLog({ q, action, page }: { q?: string; action?: string; page: number }) {
  const where: Prisma.AuditEntryWhereInput = {
    action,
    ...(q && { OR: [{ actorName: containing(q) }, { target: containing(q) }] }),
  };
  const [entries, total] = await db.$transaction([
    db.auditEntry.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.auditEntry.count({ where }),
  ]);
  return { entries, total, pages: Math.ceil(total / PER_PAGE) };
}
