import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Page } from '@/ui/page';
import { notes } from '../notes';

interface Props {
  params: Promise<{ slug: string }>;
}

const find = async (params: Props['params']) => {
  const { slug } = await params;
  return notes.find((note) => note.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const note = await find(params);
  return note ? { title: note.title, description: note.about } : {};
}

export default async function NotePage({ params }: Props) {
  const note = (await find(params)) ?? notFound();
  const { title, about, body: Body, sources } = note;
  return (
    <Page narrow title={title} note={about}>
      <article className="reading px-4 py-6 sm:px-6">
        <Body />
      </article>
      {sources && (
        <section aria-labelledby="sources" className="border-t border-hair px-4 py-5 sm:px-6">
          <h2 id="sources" className="caps mb-2">
            Where this comes from
          </h2>
          <ul className="grid gap-1 text-sm">
            {sources.map(([name, href]) => (
              <li key={href}>
                <a href={href} rel="noopener" className="link">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <nav
        aria-label="Other notes"
        className="flex flex-wrap gap-x-8 gap-y-2 border-t border-ink p-4 sm:px-6"
      >
        {notes
          .filter((other) => other !== note)
          .map(({ slug, title }) => (
            <Link key={slug} href={`/notes/${slug}`} className="link">
              {title}
            </Link>
          ))}
      </nav>
    </Page>
  );
}
