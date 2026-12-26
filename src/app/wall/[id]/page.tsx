import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ago } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { byId } from '@/lib/schemas';
import { blockBetween } from '@/server/blocks';
import { db } from '@/server/db';
import { hasNews } from '@/server/notices';
import { myLikes, postFields, stillUp } from '@/server/posts';
import { viewer } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { LetIn } from '@/ui/block';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { LikeButton, PostFoot } from '@/ui/post';
import { Seen } from '@/ui/seen';
import { Report } from '@/ui/report';
import { SendForm } from '@/ui/send-form';
import { Words } from '@/ui/words';

interface Props {
  params: Promise<{ id: string }>;
}

const find = cache(async (params: Props['params']) => {
  const id = byId.safeParse(await params).data?.id;
  return id ? db.post.findFirst({ where: { id, ...stillUp }, select: postFields }) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await find(params);
  if (!post) return {};
  return { title: `${nameOf(post.author)} on the wall`, description: post.caption ?? undefined };
}

export default async function PostPage({ params }: Props) {
  const post = (await find(params)) ?? notFound();
  const { id, author, caption, imageKey, imageWidth, imageHeight, imageAlt, createdAt } = post;
  const me = await viewer();
  const [likes, comments] = await Promise.all([
    myLikes(me, [post]),
    db.comment.findMany({
      where: { postId: id, author: { suspendedAt: null } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 300,
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, name: true, username: true, image: true } },
      },
    }),
  ]);
  const name = nameOf(author);
  const mine = me?.id === author.id;
  const blocked = me && !mine && (await blockBetween(me.id, author.id));

  return (
    <Page
      narrow={!imageKey}
      title={
        <Link href={`/people/${author.username}`} className="hover:text-violet">
          {name}
        </Link>
      }
      note={<time dateTime={createdAt.toISOString()}>{ago(createdAt)}</time>}
      actions={
        mine && (
          <SendForm
            to={`/api/posts/${id}`}
            method="DELETE"
            submit="Take it down"
            look="red"
            className=""
          />
        )
      }
    >
      {mine && (await hasNews(me.id, `/wall/${id}`)) && <Seen href={`/wall/${id}`} />}
      <div className={imageKey ? 'grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : undefined}>
        {imageKey && (
          <div className="grid content-start justify-items-center bg-wall">
            <Image
              src={`/files/${imageKey}`}
              alt={imageAlt ?? `A picture by ${name}`}
              width={imageWidth!}
              height={imageHeight!}
              priority
              sizes="(width < 64rem) 100vw, 60vw"
              // as wide as there is room, and never taller than the window
              style={{ width: `min(100%, ${(85 * imageWidth!) / imageHeight!}vh)` }}
              className="h-auto"
            />
          </div>
        )}
        <div className="border-ink max-lg:border-t lg:border-l">
          <div className="grid gap-3 p-4 sm:p-6">
            {caption && <Words className="text-lg">{caption}</Words>}
            <PostFoot post={post} />
            <div className="flex items-center gap-2">
              <LikeButton post={post} on={likes.has(id)} signedIn={!!me} wide />
              {me && !mine && (
                <Report target="POST" id={id} what="the post" className="top-full left-0 mt-2" />
              )}
            </div>
          </div>
          <section aria-labelledby="said" className="border-t border-ink">
            <h2 id="said" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
              {comments.length === 1 ? 'One comment' : `${comments.length || 'No'} comments`}
            </h2>
            <ul className="divide-y divide-hair">
              {comments.map(({ id: key, body, author: who, createdAt: at }) => (
                <li key={key} className="flex items-start gap-3 px-4 py-3 sm:px-6">
                  <Avatar name={nameOf(who)} image={who.image} />
                  <div className="min-w-0 flex-1">
                    <p>
                      <Link
                        href={`/people/${who.username}`}
                        className="font-semibold hover:text-violet"
                      >
                        {nameOf(who)}
                      </Link>{' '}
                      <time dateTime={at.toISOString()} className="text-sm text-soft">
                        {ago(at)}
                      </time>
                    </p>
                    <Words>{body}</Words>
                  </div>
                  {me && who.id !== me.id && (
                    <Report target="COMMENT" id={key} what={`what ${nameOf(who)} said`} />
                  )}
                  {(mine || who.id === me?.id) && (
                    <SendForm
                      to={`/api/comments/${key}`}
                      method="DELETE"
                      submit="Remove"
                      look="line"
                      className=""
                    />
                  )}
                </li>
              ))}
            </ul>
            <div className="border-t border-hair p-4 sm:p-6">
              {blocked && blocked.mine ? (
                <div className="grid justify-items-start gap-3">
                  <p>You do not want to hear from {name}.</p>
                  <LetIn username={author.username!} />
                </div>
              ) : blocked && blocked.theirs ? (
                <p>{name} is not taking comments.</p>
              ) : me ? (
                <SendForm to={`/api/posts/${id}/comments`} submit="Say it" done="" clear>
                  <Field label="Say something">
                    {(ids) => (
                      <textarea
                        {...ids}
                        name="body"
                        rows={3}
                        maxLength={1000}
                        required
                        className="field"
                      />
                    )}
                  </Field>
                </SendForm>
              ) : (
                <p>
                  <Link href={`/sign-in?next=/wall/${id}`} className="link">
                    Sign in
                  </Link>{' '}
                  to say something.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </Page>
  );
}
