import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { styles } from '@/lib/labels';
import { nameOf } from '@/lib/people';
import { byUsername, pageNumber } from '@/lib/schemas';
import { blockBetween } from '@/server/blocks';
import { db } from '@/server/db';
import { likedBy, myLikes, postsBy } from '@/server/posts';
import { viewer } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { Block, LetIn } from '@/ui/block';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PostWall } from '@/ui/post';
import { Report } from '@/ui/report';
import { Tabs } from '@/ui/tabs';
import { Toggle } from '@/ui/toggle';
import { Verified } from '@/ui/verified';
import { Words } from '@/ui/words';

interface Props {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ show?: string; page?: string }>;
}

const find = cache(async (params: Props['params']) => {
  const username = byUsername.safeParse(await params).data?.username;
  if (!username) return null;
  return db.user.findFirst({
    where: { username, suspendedAt: null },
    select: {
      id: true,
      name: true,
      username: true,
      image: true,
      bio: true,
      taste: true,
      artist: { select: { slug: true, name: true, city: true, verified: true } },
      shop: { select: { slug: true, name: true } },
      _count: {
        select: {
          posts: true,
          followers: { where: { follower: { suspendedAt: null } } },
          following: { where: { following: { suspendedAt: null } } },
        },
      },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await find(params);
  return person ? { title: nameOf(person), description: person.bio ?? undefined } : {};
}

export default async function Person({ params, searchParams }: Props) {
  const person = (await find(params)) ?? notFound();
  const { id, username, image, bio, taste, artist, shop, _count: counts } = person;
  const [me, asked] = await Promise.all([viewer(), searchParams]);
  const page = pageNumber.parse(asked.page);
  const showLiked = asked.show === 'liked';
  const [{ posts, pages }, followed, blocked] = await Promise.all([
    showLiked ? likedBy(id, page) : postsBy(id, page),
    me && db.follow.count({ where: { followerId: me.id, followingId: id } }),
    me && me.id !== id && blockBetween(me.id, id),
  ]);
  const name = nameOf(person);
  const own = me?.id === id;
  const at = `/people/${username}`;

  return (
    <Page
      title={name}
      note={`@${username}`}
      actions={
        own ? (
          <ButtonLink href="/settings">Edit your page</ButtonLink>
        ) : (
          <>
            {artist && <ButtonLink href={`/messages/${username}`}>Write to them</ButtonLink>}
            <Toggle
              to={`/api${at}/follow`}
              icon="person"
              says={['Follow', 'Following']}
              what={name}
              count={counts.followers}
              on={!!followed}
              signedIn={!!me}
              wide
            />
          </>
        )
      }
    >
      <div className="grid gap-6 border-b border-ink p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-6">
        <Avatar name={name} image={image} className="size-24 text-3xl" />
        <div className="grid content-start gap-3">
          {bio && <Words className="max-w-prose text-lg">{bio}</Words>}
          {artist && (
            <p>
              Tattoos{artist.city && ` in ${artist.city}`} as{' '}
              <Link href={`/artists/${artist.slug}`} className="link">
                {artist.name}
              </Link>
              {artist.verified && <Verified />}
            </p>
          )}
          {shop && (
            <p>
              Runs{' '}
              <Link href={`/shops/${shop.slug}`} className="link">
                {shop.name}
              </Link>
            </p>
          )}
          {taste.length > 0 && (
            <p className="text-soft">
              Likes {taste.map((style) => styles[style].toLowerCase()).join(', ')}
            </p>
          )}
          {blocked && (
            <div className="flex items-center gap-4">
              {blocked.mine ? (
                <LetIn username={username!} />
              ) : (
                <Block username={username!} name={name} className="top-full left-0 mt-2" />
              )}
              <Report target="PERSON" id={id} what={name} className="top-full left-0 mt-2" />
            </div>
          )}
        </div>
        <dl className="flex gap-6 sm:text-right">
          {[
            ['Posts', counts.posts],
            ['Followers', counts.followers],
            ['Follows', counts.following],
          ].map(([what, count]) => (
            <div key={what} className="flex flex-col-reverse justify-end">
              <dt className="caps text-soft">{what}</dt>
              <dd className="text-3xl font-semibold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Tabs
        label="Their wall"
        tabs={[
          { href: at, label: 'Posts', here: !showLiked },
          { href: `${at}?show=liked`, label: 'Liked', here: showLiked },
        ]}
      />
      {posts.length ? (
        <PostWall
          posts={posts}
          likes={await myLikes(me, posts)}
          signedIn={!!me}
          page={page}
          pages={pages}
          href={showLiked ? `${at}?show=liked&` : `${at}?`}
        />
      ) : (
        <p className="px-4 py-12 text-lg sm:px-6">
          {showLiked ? 'Nothing liked yet.' : 'Nothing on the wall yet.'}
        </p>
      )}
    </Page>
  );
}
