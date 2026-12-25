import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pageNumber } from '@/lib/schemas';
import { tagFrom } from '@/lib/tags';
import { myLikes, tagged } from '@/server/posts';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PostWall } from '@/ui/post';

interface Props {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = tagFrom.safeParse((await params).tag).data;
  return tag ? { title: `#${tag}`, description: `Everything on the wall tagged #${tag}.` } : {};
}

export default async function Tagged({ params, searchParams }: Props) {
  const tag = tagFrom.safeParse((await params).tag).data ?? notFound();
  const page = pageNumber.parse((await searchParams).page);
  const [me, { posts, total, pages }] = await Promise.all([viewer(), tagged(tag, page)]);
  return (
    <Page
      title={`#${tag}`}
      note={total === 1 ? 'One post.' : `${total || 'No'} posts.`}
      actions={<ButtonLink href="/wall">The whole wall</ButtonLink>}
    >
      {posts.length ? (
        <PostWall
          posts={posts}
          likes={await myLikes(me, posts)}
          signedIn={!!me}
          page={page}
          pages={pages}
          href={`/wall/tagged/${encodeURIComponent(tag)}?`}
        />
      ) : (
        <p className="px-4 py-16 text-lg sm:px-6">Nobody has used this tag.</p>
      )}
    </Page>
  );
}
