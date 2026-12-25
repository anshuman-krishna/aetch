import Link from 'next/link';

interface Tab {
  href: string;
  label: string;
  count?: number;
  here: boolean;
}

/** Different sides of the same page, each with its own address. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap gap-x-6 border-b border-hair px-4 text-xl font-semibold sm:px-6"
    >
      {tabs.map(({ href, label: text, count, here }) => (
        <Link
          key={href}
          href={href}
          scroll={false}
          aria-current={here ? 'page' : undefined}
          className="py-3 text-soft hover:text-violet aria-[current]:text-ink aria-[current]:shadow-[inset_0_-3px_var(--ink)]"
        >
          {text}
          {count !== undefined && (
            <span className="text-base font-normal tabular-nums"> {count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
