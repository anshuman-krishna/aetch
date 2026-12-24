import { safeNext } from '@/lib/next-path';
import { db } from '@/server/db';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';

/** Only `next dev` compiles this page. */
export default async function DevSignIn({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const people = await db.user.findMany({
    where: { username: { not: null } },
    include: { artist: { select: { city: true } }, shops: { select: { name: true } } },
    orderBy: [{ isAdmin: 'desc' }, { createdAt: 'asc' }],
    take: 60,
  });
  return (
    <Page
      narrow
      title="Walk in"
      note="Everybody here is made up. This page does not exist in a production build."
    >
      <ul>
        {people.map(({ id, name, username, isAdmin, artist, shops }) => (
          <li
            key={id}
            className="flex items-center justify-between gap-4 border-b border-hair px-4 py-3 last:border-0 sm:px-6"
          >
            <p>
              <span className="font-semibold">{name}</span>{' '}
              <span className="text-soft">@{username}</span>
              <span className="block text-sm text-soft">
                {[
                  isAdmin && 'keeps the site clean',
                  artist && `tattoos${artist.city ? ` in ${artist.city}` : ''}`,
                  shops[0] && `runs ${shops[0].name}`,
                ]
                  .filter(Boolean)
                  .join(', ') || 'looking for a tattoo'}
              </span>
            </p>
            <SendForm
              to="/api/dev/sign-in"
              submit={`Be ${name?.split(' ')[0]}`}
              look="line"
              done=""
            >
              <input type="hidden" name="userId" value={id} />
              <input type="hidden" name="next" value={next} />
            </SendForm>
          </li>
        ))}
      </ul>
    </Page>
  );
}
