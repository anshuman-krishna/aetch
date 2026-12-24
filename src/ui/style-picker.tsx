import type { Style } from '@prisma/client';
import { styles } from '@/lib/labels';

/** Checkboxes that read as a row of labels. */
export function StylePicker({
  name,
  legend,
  picked = [],
}: {
  name: string;
  legend: string;
  picked?: Style[];
}) {
  return (
    <fieldset>
      <legend className="caps mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(styles).map(([value, label]) => (
          <label
            key={value}
            className="cursor-pointer border border-soft px-2.5 py-1 select-none hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet"
          >
            <input
              type="checkbox"
              name={name}
              value={value}
              data-list
              defaultChecked={picked.includes(value as Style)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
