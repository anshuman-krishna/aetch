import type { Metadata } from 'next';
import { z } from 'zod';
import { keysOf } from '@/lib/labels';
import { pageNumber } from '@/lib/schemas';
import { following, latest, mostLiked, myLikes } from '@/server/posts';
import { requireViewer, viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PostWall } from '@/ui/post';
import { Tabs } from '@/ui/tabs';

export const metadata: Metadata = {
  title: 'The wall',
  description: 'Fresh lines, healed pieces and new sheets, put up by the people here.',
};

const orders = { latest: 'Latest', following: 'People you follow', liked: 'Liked this week' };
const order = z.enum(keysOf(orders)).catch('latest');

const nothing: typeof orders = {
  latest: 'Nobody has put anything up yet. You could be the first.',
  following: 'The people you follow have not put anything up. Or you do not follow anybody yet.',
  liked: 'Nothing was liked in the last seven days.',
};

export default async function Wall({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; page?: string }>;
}) {
  const asked = await searchParams;
  const show = order.parse(asked.show);
  const page = pageNumber.parse(asked.page);
  const me = show === 'following' ? await requireViewer('/wall?show=following') : await viewer();
  const { posts, pages } = await (show === 'following'
    ? following(me!, page)
    : show === 'liked'
      ? mostLiked(page)
      : latest(page));

  return (
    <Page
      title="The wall"
      note="Fresh lines, healed pieces, new sheets, and whatever else people put up."
      actions={<ButtonLink href="/wall/new">Put something up</ButtonLink>}
    >
      <Tabs
        label="Order"
        tabs={Object.entries(orders).map(([key, label]) => ({
          href: key === 'latest' ? '/wall' : `/wall?show=${key}`,
          label,
          here: key === show,
        }))}
      />
      {posts.length ? (
        <PostWall
          posts={posts}
          likes={await myLikes(me, posts)}
          signedIn={!!me}
          page={page}
          pages={pages}
          href={show === 'latest' ? '/wall?' : `/wall?show=${show}&`}
        />
      ) : (
        <p className="max-w-prose px-4 py-16 text-lg sm:px-6">{nothing[show]}</p>
      )}
    </Page>
  );
}
