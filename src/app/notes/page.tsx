import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/ui/page';
import { notes } from './notes';

export const metadata: Metadata = {
  title: 'Notes',
  description: 'What to know before a tattoo, right after it and twenty years later.',
};

export default function Notes() {
  return (
    <Page
      narrow
      title="Notes"
      note="Before a tattoo, right after it and twenty years later. And what this site remembers."
    >
      <ul className="divide-y divide-hair">
        {notes.map(({ slug, title, about }) => (
          <li key={slug} className="relative px-4 py-5 hover:bg-wall sm:px-6">
            <h2 className="gothic text-4xl">
              <Link
                href={`/notes/${slug}`}
                className="after:absolute after:inset-0 hover:text-violet"
              >
                {title}
              </Link>
            </h2>
            <p className="mt-1 text-lg">{about}</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
