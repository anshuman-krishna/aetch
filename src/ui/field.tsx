import clsx from 'clsx';
import { useId, type ReactElement, type ReactNode } from 'react';

interface Props {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: (ids: { id: string; 'aria-describedby'?: string }) => ReactElement;
}

/** A label, the control, and the small print, tied together for screen readers. */
export function Field({ label, hint, className, children }: Props) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={clsx('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="caps">
        {label}
      </label>
      {children({ id, 'aria-describedby': hintId })}
      {hint && (
        <p id={hintId} className="text-sm text-soft">
          {hint}
        </p>
      )}
    </div>
  );
}
