import type { Design } from '@prisma/client';
import { details, palettes, placements } from '@/lib/labels';
import { Field } from '@/ui/field';
import { Select } from '@/ui/select';
import { StylePicker } from '@/ui/style-picker';

type Editable = Pick<
  Design,
  'title' | 'notes' | 'styles' | 'placement' | 'palette' | 'detail' | 'minWidthCm' | 'oneOff'
>;

export function DesignFields({ design }: { design?: Editable }) {
  return (
    <>
      <Field label="Title">
        {(ids) => (
          <input
            {...ids}
            name="title"
            defaultValue={design?.title}
            required
            maxLength={80}
            className="field"
          />
        )}
      </Field>
      <StylePicker name="styles" legend="Style, up to four" picked={design?.styles} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Ink">
          {(ids) => (
            <Select {...ids} name="palette" options={palettes} defaultValue={design?.palette} />
          )}
        </Field>
        <Field label="How much work is in it" hint="Goes into the price estimate.">
          {(ids) => (
            <Select
              {...ids}
              name="detail"
              options={details}
              defaultValue={design?.detail ?? 'MODERATE'}
            />
          )}
        </Field>
        <Field label="Made for">
          {(ids) => (
            <Select
              {...ids}
              name="placement"
              options={placements}
              none="Any place"
              defaultValue={design?.placement ?? ''}
            />
          )}
        </Field>
        <Field
          label="Smallest width in cm"
          hint="Below this it would blur. Leave empty if any size works."
        >
          {(ids) => (
            <input
              {...ids}
              type="number"
              name="minWidthCm"
              defaultValue={design?.minWidthCm ?? ''}
              min={0.5}
              max={100}
              step={0.5}
              className="field"
            />
          )}
        </Field>
      </div>
      <Field label="Notes">
        {(ids) => (
          <textarea
            {...ids}
            name="notes"
            defaultValue={design?.notes ?? ''}
            rows={3}
            maxLength={1000}
            className="field"
          />
        )}
      </Field>
      <label className="flex items-baseline gap-3">
        <input
          type="checkbox"
          name="oneOff"
          defaultChecked={design?.oneOff}
          className="size-4 translate-y-0.5 accent-violet"
        />
        <span>Tattoo it only once. As soon as somebody books it, it is stamped as taken.</span>
      </label>
    </>
  );
}
