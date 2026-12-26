import { ago } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { threadsOf } from '@/server/messages';
import { viewer } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { NavLink } from '@/ui/nav-link';
import { Page } from '@/ui/page';

/** The people on the left, one thread on the right. A phone has room for one of the two. */
export default async function Messages({ children }: { children: React.ReactNode }) {
  const me = await viewer();
  // the page itself knows where to come back to after signing in
  if (!me) return children;
  const threads = await threadsOf(me);
  return (
    <Page title="Messages">
      {threads.length ? (
        <div className="group/messages grid grid-cols-1 md:min-h-[32rem] md:grid-cols-[20rem_minmax(0,1fr)]">
          <nav
            aria-label="People you write with"
            className="border-ink max-md:group-has-data-thread/messages:hidden md:border-r"
          >
            <ul className="divide-y divide-hair border-hair md:border-b">
              {threads.map(({ them, body, createdAt, mine, unread }) => (
                <li key={them.id}>
                  <NavLink
                    href={`/messages/${them.username}`}
                    className="flex gap-3 px-4 py-3 aria-[current=page]:bg-wall sm:px-6 md:px-4"
                  >
                    <Avatar name={nameOf(them)} image={them.image} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-semibold">{nameOf(them)}</span>
                        <span className="shrink-0 text-sm text-soft">{ago(createdAt)}</span>
                      </span>
                      <span className={`block truncate ${unread ? 'font-semibold' : 'text-soft'}`}>
                        {mine && 'You: '}
                        {body}
                      </span>
                      {unread && <span className="sr-only">(new)</span>}
                    </span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          {children}
        </div>
      ) : (
        children
      )}
    </Page>
  );
}
