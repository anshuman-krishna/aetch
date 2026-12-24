import { ButtonLink } from './button';

/** Which sheet of how many. Each one has its own address, so it can be shared and gone back to. */
export function SheetsNav({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages < 2) return null;
  return (
    <nav
      aria-label="Sheets"
      className="flex items-center justify-between gap-4 border-t border-ink px-4 py-3 sm:px-6"
    >
      {page > 1 ? <ButtonLink href={href(page - 1)}>Previous</ButtonLink> : <span />}
      <p className="caps">
        Sheet {page} of {pages}
      </p>
      {page < pages ? <ButtonLink href={href(page + 1)}>Next</ButtonLink> : <span />}
    </nav>
  );
}
