import type { Shop } from '@prisma/client';
import { writeSpot, type Spot } from '@/lib/map';
import { Field } from '@/ui/field';
import { SpotField } from './spot-field';

type Text = 'name' | 'street' | 'postcode' | 'city' | 'region' | 'country' | 'phone' | 'email';

/** What people read about a shop. Used when opening its page and when editing it. */
export function ShopFields({ shop }: { shop?: Shop }) {
  const text = (label: string, name: Text | 'website', maxLength: number, rest = {}) => (
    <Field label={label}>
      {(ids) => (
        <input
          {...ids}
          name={name}
          defaultValue={shop?.[name] ?? ''}
          maxLength={maxLength}
          className="field"
          {...rest}
        />
      )}
    </Field>
  );
  return (
    <>
      {text('What it is called', 'name', 80, { required: true, minLength: 2 })}
      <Field label="About it">
        {(ids) => (
          <textarea
            {...ids}
            name="description"
            defaultValue={shop?.description ?? ''}
            rows={4}
            maxLength={2000}
            className="field"
          />
        )}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        {text('Street and number', 'street', 120, { autoComplete: 'street-address' })}
        {text('Postcode', 'postcode', 20, { autoComplete: 'postal-code' })}
        {text('City', 'city', 80, { required: true })}
        {text('State or region', 'region', 80)}
        {text('Country', 'country', 80, { required: true, autoComplete: 'country-name' })}
        {text('Phone', 'phone', 30, { type: 'tel' })}
        {text('Mail address', 'email', 200, { type: 'email' })}
        {text('Website', 'website', 200, { type: 'url', placeholder: 'https://' })}
      </div>
      <SpotField saved={shop?.latitude != null ? writeSpot(shop as Spot) : undefined} />
    </>
  );
}
