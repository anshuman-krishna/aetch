import type { Artist } from '@prisma/client';
import { currencies, timeZones } from '@/lib/places';
import { Field } from '@/ui/field';
import { Select } from '@/ui/select';
import { StylePicker } from '@/ui/style-picker';
import { ZoneSelect } from '@/ui/zone-select';

/** What people read about an artist. Used when opening the page and when editing it. */
export function ArtistFields({ artist, name }: { artist?: Artist; name?: string }) {
  const text = (field: 'city' | 'country' | 'website' | 'instagram', maxLength: number) => ({
    name: field,
    defaultValue: artist?.[field] ?? '',
    maxLength,
    className: 'field',
  });
  return (
    <>
      <Field label="The name you tattoo under">
        {(ids) => (
          <input
            {...ids}
            name="name"
            defaultValue={artist?.name ?? name}
            required
            minLength={2}
            maxLength={80}
            className="field"
          />
        )}
      </Field>
      <StylePicker name="styles" legend="What you do" picked={artist?.styles} />
      <Field label="About your work">
        {(ids) => (
          <textarea
            {...ids}
            name="bio"
            defaultValue={artist?.bio ?? ''}
            rows={4}
            maxLength={2000}
            className="field"
          />
        )}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="City">{(ids) => <input {...ids} {...text('city', 80)} />}</Field>
        <Field label="Country">{(ids) => <input {...ids} {...text('country', 80)} />}</Field>
        <Field label="Time zone" hint="Your hours and bookings run on this clock.">
          {(ids) => <ZoneSelect {...ids} zones={timeZones()} saved={artist?.timeZone} />}
        </Field>
        <Field label="Instagram name">
          {(ids) => <input {...ids} {...text('instagram', 31)} autoCapitalize="none" />}
        </Field>
        <Field label="Rate per hour" hint="Shown on your page and used for estimates.">
          {(ids) => (
            <input
              {...ids}
              type="number"
              name="hourlyRate"
              defaultValue={artist?.hourlyRate ?? ''}
              min={1}
              max={1_000_000}
              className="field"
            />
          )}
        </Field>
        <Field label="Currency">
          {(ids) => (
            <Select
              {...ids}
              name="currency"
              options={currencies()}
              defaultValue={artist?.currency ?? 'EUR'}
            />
          )}
        </Field>
      </div>
      <Field label="Website">
        {(ids) => <input {...ids} {...text('website', 200)} type="url" placeholder="https://" />}
      </Field>
    </>
  );
}
