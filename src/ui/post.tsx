import Image from 'next/image';
import Link from 'next/link';
import { ago } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import type { WallPost } from '@/server/posts';
import { Avatar } from './avatar';
import { Icon } from './icons';
import { SheetsNav } from './sheets-nav';
import { Toggle } from './toggle';
import { Words } from './words';

/** What hangs below a post: tags, the drawing it is about, and where its link goes. */
export function PostFoot({ post }: { post: WallPost }) {
  const { tags, design, link } = post;
  return (
    <>
      {design && (
        <p>
          <Link href={`/flash/${design.slug}`} className="link">
            No. {design.number}, {design.title}
          </Link>
        </p>
      )}
      {tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-x-3">
          {tags.map((tag) => (
            <li key={tag}>
              <Link
                href={`/wall/tagged/${encodeURIComponent(tag)}`}
                className="text-soft hover:text-violet"
              >
                #{tag}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {link?.title && (
        <a
          href={link.url}
          rel="nofollow noopener ugc"
          className="block border border-hair px-3 py-2 hover:border-violet hover:text-violet"
        >
          <span className="caps block text-soft">{new URL(link.url).host}</span>
          <span className="block font-semibold">{link.title}</span>
          {link.description && (
            <span className="line-clamp-2 text-sm text-soft">{link.description}</span>
          )}
        </a>
      )}
    </>
  );
}

export const LikeButton = ({
  post: { id, author, likeCount },
  ...rest
}: {
  post: WallPost;
  on: boolean;
  signedIn: boolean;
  wide?: boolean;
}) => (
  <Toggle
    to={`/api/posts/${id}/like`}
    icon="heart"
    says={['Like', 'Liked']}
    what={`the post by ${nameOf(author)}`}
    count={likeCount}
    {...rest}
  />
);

function Post({
  post,
  liked,
  signedIn,
  first,
}: {
  post: WallPost;
  liked: boolean;
  signedIn: boolean;
  first: boolean;
}) {
  const { id, author, caption, imageKey, imageWidth, imageHeight, imageAlt, createdAt } = post;
  const name = nameOf(author);
  return (
    <li className="break-inside-avoid border-b border-hair">
      <header className="flex items-center gap-3 px-4 py-3">
        <Avatar name={name} image={author.image} />
        <Link href={`/people/${author.username}`} className="font-semibold hover:text-violet">
          {name}
        </Link>
        <Link href={`/wall/${id}`} className="ml-auto text-sm text-soft hover:text-violet">
          <time dateTime={createdAt.toISOString()}>{ago(createdAt)}</time>
        </Link>
      </header>
      {imageKey && (
        <Link href={`/wall/${id}`} className="block outline-offset-[-3px]">
          <Image
            src={`/files/${imageKey}`}
            alt={imageAlt ?? `A picture by ${name}`}
            width={imageWidth!}
            height={imageHeight!}
            priority={first}
            sizes="(width < 40rem) 100vw, (width < 64rem) 50vw, 28rem"
            className="h-auto max-h-[36rem] w-full object-cover"
          />
        </Link>
      )}
      <div className="grid gap-2 px-4 py-3">
        {caption && (
          <Words className={imageKey ? 'line-clamp-6' : 'line-clamp-[12] text-lg leading-snug'}>
            {caption}
          </Words>
        )}
        <PostFoot post={post} />
        <p className="-ml-1 flex items-center gap-4">
          <LikeButton post={post} on={liked} signedIn={signedIn} />
          <Link
            href={`/wall/${id}#said`}
            className="inline-flex items-center gap-1 p-1 text-sm tabular-nums hover:text-violet"
          >
            <Icon name="comment" />
            <span className="sr-only">Comments on the post by {name},</span>
            {post.commentCount}
          </Link>
        </p>
      </div>
    </li>
  );
}

/** Set like a newspaper: columns read from top to bottom, with a line between them. */
export function PostWall({
  posts,
  likes,
  signedIn,
  page = 1,
  pages = 1,
  href,
}: {
  posts: WallPost[];
  likes: Set<string>;
  signedIn: boolean;
  page?: number;
  pages?: number;
  /** where another page of the same is, `?` or `&` included */
  href?: string;
}) {
  return (
    <>
      <ul className="gap-0 [column-rule:1px_solid_var(--hair)] sm:columns-2 lg:columns-3">
        {posts.map((post, i) => (
          <Post
            key={post.id}
            post={post}
            liked={likes.has(post.id)}
            signedIn={signedIn}
            first={i < 2}
          />
        ))}
      </ul>
      <SheetsNav page={page} pages={pages} href={(to) => `${href}page=${to}`} />
    </>
  );
}
