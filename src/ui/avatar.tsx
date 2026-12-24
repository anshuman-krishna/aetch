import clsx from 'clsx';

interface Props {
  name: string;
  image?: string | null;
  className?: string;
}

/** Decorative: the name always stands next to it. */
export function Avatar({ name, image, className = 'size-9 text-sm' }: Props) {
  if (image)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- one small size, already made on upload
      <img
        src={`/files/${image}/thumb`}
        alt=""
        className={clsx('border border-ink object-cover', className)}
      />
    );
  const initials = name
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join('');
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-grid shrink-0 place-items-center border border-ink bg-plate font-bold text-black uppercase',
        className,
      )}
    >
      {initials}
    </span>
  );
}
