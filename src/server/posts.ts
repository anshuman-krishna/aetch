import type { Prisma } from '@prisma/client';
import { daysAgo } from '@/lib/dates';
import { splitLinks } from '@/lib/links';
import { readCard } from '@/lib/page-card';
import { website } from '@/lib/schemas';
import { db, type Tx } from './db';
import { log } from './log';
import { fetchPage } from './safe-fetch';
import type { Me } from './session';

export const postFields = {
  id: true,
  caption: true,
  imageKey: true,
  imageWidth: true,
  imageHeight: true,
  imageAlt: true,
  tags: true,
  likeCount: true,
  commentCount: true,
  createdAt: true,
  author: { select: { id: true, name: true, username: true, image: true } },
  design: { select: { title: true, slug: true, number: true } },
  link: { select: { url: true, title: true, description: true } },
} satisfies Prisma.PostSelect;

export type WallPost = Prisma.PostGetPayload<{ select: typeof postFields }>;

/** What suspended people put up is not there. */
export const stillUp = { author: { suspendedAt: null } } satisfies Prisma.PostWhereInput;

export const PER_PAGE = 18;

async function findPosts(
  where: Prisma.PostWhereInput,
  page: number,
  orderBy: Prisma.PostOrderByWithRelationInput[] = [{ createdAt: 'desc' }, { id: 'desc' }],
) {
  const all = { AND: [stillUp, where] };
  const [posts, total] = await db.$transaction([
    db.post.findMany({
      where: all,
      select: postFields,
      orderBy,
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.post.count({ where: all }),
  ]);
  return { posts, total, pages: Math.ceil(total / PER_PAGE) };
}

export const latest = (page: number) => findPosts({}, page);

export const following = (me: Me, page: number) =>
  findPosts(
    { author: { OR: [{ id: me.id }, { followers: { some: { followerId: me.id } } }] } },
    page,
  );

export const mostLiked = (page: number) =>
  findPosts({ createdAt: { gt: daysAgo(7) }, likeCount: { gt: 0 } }, page, [
    { likeCount: 'desc' },
    { commentCount: 'desc' },
    { createdAt: 'desc' },
  ]);

export const tagged = (tag: string, page: number) => findPosts({ tags: { has: tag } }, page);

export const postsBy = (authorId: string, page: number) => findPosts({ authorId }, page);

export const likedBy = (userId: string, page: number) =>
  findPosts({ likes: { some: { userId } } }, page);

export const showing = (designId: string) => findPosts({ designId }, 1);

/** Which of these the reader likes. */
export async function myLikes(me: Me | null, posts: { id: string }[]) {
  if (!me || !posts.length) return new Set<string>();
  const likes = await db.postLike.findMany({
    where: { userId: me.id, postId: { in: posts.map(({ id }) => id) } },
    select: { postId: true },
  });
  return new Set(likes.map(({ postId }) => postId));
}

/** Takes a comment away and counts it out. */
export async function removeComment(tx: Tx, id: string, postId: string) {
  const { count } = await tx.comment.deleteMany({ where: { id } });
  if (count)
    await tx.post.update({ where: { id: postId }, data: { commentCount: { decrement: count } } });
  return count;
}

/** What the first link in a text says about itself, read once a week at most. */
export async function addCard(postId: string, caption: string) {
  const url = website.safeParse(splitLinks(caption)[1]).data;
  if (!url) return;
  const known = await db.linkPreview.findUnique({ where: { url } });
  if (!known || known.fetchedAt < daysAgo(7)) {
    let card;
    try {
      card = readCard(await fetchPage(url));
    } catch (err) {
      // most links that cannot be read are simply dead. the address is still in the text
      log.info({ err, url }, 'no card for a link');
    }
    const data = {
      title: card?.title ?? null,
      description: card?.description ?? null,
      fetchedAt: new Date(),
    };
    await db.linkPreview.upsert({ where: { url }, create: { url, ...data }, update: data });
  }
  await db.post.updateMany({ where: { id: postId }, data: { linkUrl: url } });
}
