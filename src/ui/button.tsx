import clsx from 'clsx';
import Link from 'next/link';
import type { ComponentProps } from 'react';

const looks = {
  solid: 'border-ink bg-ink text-paper hover:border-violet hover:bg-violet',
  line: 'border-ink bg-paper text-ink hover:border-violet hover:text-violet',
  red: 'border-red bg-paper text-red hover:bg-red hover:text-paper',
  plain: 'border-transparent text-ink underline-offset-4 hover:text-violet hover:underline',
};

interface Look {
  look?: keyof typeof looks;
  small?: boolean;
}

const shape = ({ look = 'line', small }: Look, className?: string) =>
  clsx(
    'inline-flex items-center justify-center gap-2 border font-semibold whitespace-nowrap',
    'disabled:cursor-not-allowed disabled:border-dashed disabled:border-soft disabled:bg-transparent disabled:text-soft',
    small ? 'min-h-8 px-2.5 text-sm' : 'min-h-11 px-4',
    looks[look],
    className,
  );

export function Button({
  look,
  small,
  className,
  type = 'button',
  ...rest
}: ComponentProps<'button'> & Look) {
  return <button type={type} className={shape({ look, small }, className)} {...rest} />;
}

export function ButtonLink({
  look,
  small,
  className,
  ...rest
}: ComponentProps<typeof Link> & Look) {
  return <Link className={shape({ look, small }, className)} {...rest} />;
}

/** For a file to keep. The router only knows pages, and gets stuck on anything else. */
export function ButtonFile({ look, small, className, ...rest }: ComponentProps<'a'> & Look) {
  return <a className={shape({ look, small }, className)} {...rest} />;
}
