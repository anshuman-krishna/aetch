import type { ComponentProps } from 'react';

/** A select over one of our lists of labels. */
export function Select({
  options,
  none,
  ...rest
}: ComponentProps<'select'> & { options: Record<string, string>; none?: string }) {
  return (
    <select className="field" {...rest}>
      {none !== undefined && <option value="">{none}</option>}
      {Object.entries(options).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
