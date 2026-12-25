import { DELETE as uncomment } from '@/app/api/comments/[id]/route';
import { DELETE as unfollow, PUT as follow } from '@/app/api/people/[username]/follow/route';
import { POST as comment } from '@/app/api/posts/[id]/comments/route';
import { DELETE as unlike, PUT as like } from '@/app/api/posts/[id]/like/route';
import { DELETE as takeDown } from '@/app/api/posts/[id]/route';
import { POST as putUp } from '@/app/api/posts/route';
import { daysAgo } from '@/lib/dates';
import { db } from '@/server/db';
import { addCard, following, latest, likedBy, mostLiked, postsBy, tagged } from '@/server/posts';
import { fetchPage } from '@/server/safe-fetch';
import { sessionFrom } from '@/server/session';
import { load } from '@/server/storage';
import { letters } from './letters';
import { aPicture, ownFolder, upload } from './uploads';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/safe-fetch', () => ({ fetchPage: jest.fn() }));
const fetched = jest.mocked(fetchPage);

ownFolder();

async function somebody(data: Parameters<typeof aPerson>[0] = {}) {
  const user = await aPerson(data);
  const as = await signedIn(user);
  return { ...user, username: user.username!, as, me: (await sessionFrom(as))! };
}

type Somebody = Awaited<ReturnType<typeof somebody>>;

const aPost = (author: { id: string }, data: object = {}) =>
  db.post.create({ data: { authorId: author.id, caption: 'words', ...data } });

const send = (who: Somebody, fields: object, file?: Uint8Array) =>
  call(putUp, { as: who.as, form: upload(fields, file) });

const captions = async (found: Promise<{ posts: { caption: string | null }[] }>) =>
  (await found).posts.map(({ caption }) => caption);

const press = (what: typeof like, who: Somebody, id: string) =>
  call(what, { as: who.as, method: what === like ? 'PUT' : 'DELETE', params: { id } });

const noticesOf = async ({ id }: { id: string }) =>
  (await db.notification.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } })).map(
    ({ text }) => text,
  );

describe('putting something up', () => {
  test('keeps the words, the tags and our own copy of the picture', async () => {
    const who = await somebody();
    const res = await send(
      who,
      {
        caption: ' Two weeks old. ',
        tags: '#Healed forearm',
        alt: 'a moth on a forearm',
        authorId: 'somebody-else',
        likeCount: 900,
      },
      await aPicture(),
    );
    expect(res.status).toBe(200);
    const id = res.body.next.split('/').at(-1);
    const post = await db.post.findUniqueOrThrow({ where: { id } });
    expect(post).toMatchObject({
      authorId: who.id,
      caption: 'Two weeks old.',
      tags: ['healed', 'forearm'],
      imageAlt: 'a moth on a forearm',
      imageWidth: 300,
      likeCount: 0,
    });
    expect(await load(`${post.imageKey}/thumb.webp`)).not.toBeNull();

    const remove = (as: string) => call(takeDown, { as, method: 'DELETE', params: { id } });
    expect((await remove((await somebody()).as)).status).toBe(404);
    expect((await remove(who.as)).body).toEqual({ next: '/wall' });
    expect(await load(`${post.imageKey}/thumb.webp`)).toBeNull();
    expect((await remove(who.as)).status).toBe(404);
  });

  test('takes words or a picture, but not nothing', async () => {
    const who = await somebody();
    expect((await send(who, { caption: '  ' })).status).toBe(400);
    expect((await send(who, { caption: 'x'.repeat(2001) })).status).toBe(400);
    expect((await send(who, { caption: 'words' })).status).toBe(200);
    expect((await send(who, {}, new Uint8Array(64))).status).toBe(415);
    expect(await captions(postsBy(who.id, 1))).toEqual(['words']);
  });

  test('can say which drawing it is about, as long as that one is on the wall', async () => {
    const artist = await somebody({ artist: { create: { name: 'A', slug: 'wall-a' } } });
    await db.design.create({
      data: {
        artistId: artist.me.artist!.id,
        title: 'Moth',
        slug: 'wall-moth',
        imageKey: 'designs/none',
        width: 1,
        height: 1,
      },
    });
    const who = await somebody();
    expect((await send(who, { caption: 'mine', design: 'wall-moth' })).status).toBe(200);
    expect((await latest(1)).posts[0].design).toMatchObject({ title: 'Moth' });
    expect((await send(who, { caption: 'mine', design: 'no-such-moth' })).status).toBe(404);
    await db.user.update({ where: { id: artist.id }, data: { suspendedAt: new Date() } });
    expect((await send(who, { caption: 'mine', design: 'wall-moth' })).status).toBe(404);
  });
});

describe('a link in a post', () => {
  const page = (title: string) => `<title>${title}</title>`;
  const cardOf = async (id: string) =>
    (await db.post.findUniqueOrThrow({ where: { id }, include: { link: true } })).link;

  beforeEach(() => fetched.mockReset());

  test('gets a card once the page behind it has been read', async () => {
    fetched.mockResolvedValue(page('A shop &amp; its moths'));
    const res = await send(await somebody(), { caption: 'see https://moths.example/a.' });
    await letters();
    const card = await cardOf(res.body.next.split('/').at(-1));
    expect(card).toMatchObject({ url: 'https://moths.example/a', title: 'A shop & its moths' });
  });

  test('is read once a week, however often it is shared', async () => {
    fetched.mockResolvedValue(page('First'));
    const who = await somebody();
    const [one, two] = [await aPost(who), await aPost(who)];
    await addCard(one.id, 'https://weekly.example');
    await addCard(two.id, 'https://weekly.example');
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(await cardOf(two.id)).toMatchObject({ title: 'First' });

    const url = 'https://weekly.example';
    await db.linkPreview.update({ where: { url }, data: { fetchedAt: daysAgo(8) } });
    fetched.mockResolvedValue(page('Second'));
    await addCard(two.id, url);
    expect(await cardOf(one.id)).toMatchObject({ title: 'Second' });
  });

  test('that is dead or not public leaves the post as it is, and is not tried again', async () => {
    fetched.mockRejectedValue(new Error('that address is not public'));
    const post = await aPost(await somebody());
    await addCard(post.id, 'http://169.254.169.254/latest');
    await addCard(post.id, 'http://169.254.169.254/latest');
    expect(await cardOf(post.id)).toMatchObject({ title: null });
    expect(fetched).toHaveBeenCalledTimes(1);
  });
});

test('likes count once, can be taken back, and are news once', async () => {
  const [author, a, b] = [await somebody(), await somebody({ name: 'Bo' }), await somebody()];
  const { id } = await aPost(author);
  const answers = await Promise.all([press(like, a, id), press(like, a, id), press(like, b, id)]);
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
  expect((await db.post.findUniqueOrThrow({ where: { id } })).likeCount).toBe(2);
  expect((await press(unlike, a, id)).body).toEqual({ count: 1 });
  expect((await press(unlike, a, id)).body).toEqual({ count: 1 });
  expect((await press(like, a, id)).body).toEqual({ count: 2 });
  await press(like, author, id);
  const news = await noticesOf(author);
  expect(news).toHaveLength(2);
  expect(news).toContain('Bo likes your post');
  expect(await captions(likedBy(a.id, 1))).toEqual(['words']);

  expect((await press(like, a, 'cnothingthere0000000000000')).status).toBe(404);
  expect((await call(like, { method: 'PUT', params: { id } })).status).toBe(401);
});

test('comments reach the author, and only they or the author of the post can remove one', async () => {
  const [author, a, b] = [await somebody(), await somebody({ name: 'Bo' }), await somebody()];
  const { id } = await aPost(author);
  const say = (who: Somebody, body: string) =>
    call(comment, { as: who.as, params: { id }, body: { body } });
  expect((await say(a, 'how long did it take?')).status).toBe(204);
  expect((await say(author, 'three hours')).status).toBe(204);
  expect((await say(b, `${'long '.repeat(40)}`)).status).toBe(204);
  expect((await say(b, '  ')).status).toBe(400);
  expect((await say(b, 'x'.repeat(1001))).status).toBe(400);
  const news = await noticesOf(author);
  expect(news[0]).toBe('Bo on your post: how long did it take?');
  expect(news).toHaveLength(2);
  expect(news[1].length).toBeLessThan(120);

  const all = await db.comment.findMany({ where: { postId: id }, orderBy: { createdAt: 'asc' } });
  const remove = (who: Somebody, i: number) =>
    call(uncomment, { as: who.as, method: 'DELETE', params: { id: all[i].id } });
  expect((await remove(b, 0)).status).toBe(404);
  expect((await remove(a, 1)).status).toBe(404);
  expect((await remove(a, 0)).status).toBe(204);
  expect((await remove(author, 2)).status).toBe(204);
  expect((await remove(author, 2)).status).toBe(404);
  expect(await db.post.findUniqueOrThrow({ where: { id } })).toMatchObject({ commentCount: 1 });
});

test('following shows their posts next to your own, and tells them once', async () => {
  const [me, friend, stranger] = [
    await somebody({ name: 'Bo' }),
    await somebody(),
    await somebody(),
  ];
  await aPost(friend, { caption: 'from a friend', createdAt: daysAgo(2) });
  await aPost(me, { caption: 'my own', createdAt: daysAgo(1) });
  await aPost(stranger, { caption: 'from a stranger' });
  const params = { username: friend.username };
  const go = (what: typeof follow, method: string, who = me, to = params) =>
    call(what, { as: who.as, method, params: to });

  expect(await captions(following(me.me, 1))).toEqual(['my own']);
  expect((await go(follow, 'PUT')).body).toEqual({ count: 1 });
  expect((await go(follow, 'PUT')).body).toEqual({ count: 1 });
  expect(await captions(following(me.me, 1))).toEqual(['my own', 'from a friend']);
  expect((await go(unfollow, 'DELETE')).body).toEqual({ count: 0 });
  await go(follow, 'PUT');
  expect(await noticesOf(friend)).toEqual(['Bo follows you']);

  expect((await go(follow, 'PUT', me, { username: me.username })).status).toBe(400);
  expect((await go(follow, 'PUT', me, { username: 'nobody-at-all' })).status).toBe(404);
});

test('the week’s most liked, and everything under one tag', async () => {
  const who = await somebody();
  const tags = ['only-here'];
  await aPost(who, { caption: 'old', tags, likeCount: 900, createdAt: daysAgo(8) });
  await aPost(who, { caption: 'some', tags, likeCount: 800, createdAt: daysAgo(3) });
  await aPost(who, { caption: 'most', tags, likeCount: 801, createdAt: daysAgo(6) });
  await aPost(who, { caption: 'none', tags, createdAt: daysAgo(1) });
  expect((await captions(mostLiked(1))).slice(0, 2)).toEqual(['most', 'some']);
  expect(await captions(mostLiked(1))).not.toContain('none');
  expect(await captions(tagged('only-here', 1))).toEqual(['none', 'some', 'most', 'old']);
  expect(await tagged('only', 1)).toMatchObject({ total: 0, pages: 0 });
});

test('nothing by suspended people, and nothing can be done to it', async () => {
  const [gone, who] = [await somebody(), await somebody()];
  const { id } = await aPost(gone, { tags: ['gone'] });
  await db.user.update({ where: { id: gone.id }, data: { suspendedAt: new Date() } });
  expect((await tagged('gone', 1)).total).toBe(0);
  expect((await press(like, who, id)).status).toBe(404);
  const say = call(comment, { as: who.as, params: { id }, body: { body: 'hello?' } });
  expect((await say).status).toBe(404);
  const params = { username: gone.username };
  expect((await call(follow, { as: who.as, method: 'PUT', params })).status).toBe(404);
});
