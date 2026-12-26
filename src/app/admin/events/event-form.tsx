import type { Event } from '@prisma/client';
import { clockTime, dayIn, minutesIn } from '@/lib/clock';
import { timeZones } from '@/lib/places';
import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';
import { ZoneSelect } from '@/ui/zone-select';

export function EventForm({ event }: { event?: Event }) {
  const when = (at?: Date) =>
    event && at
      ? { day: dayIn(at, event.timeZone), time: clockTime(minutesIn(at, event.timeZone)) }
      : undefined;
  const [opens, closes] = [when(event?.startsAt), when(event?.endsAt)];
  const text = (name: keyof Event & string, label: string, max: number, required = false) => (
    <Field label={label}>
      {(ids) => (
        <input
          {...ids}
          name={name}
          defaultValue={(event?.[name] as string | null) ?? ''}
          maxLength={max}
          required={required}
          className="field"
        />
      )}
    </Field>
  );
  const moment = (
    day: string,
    time: string,
    label: string,
    now?: { day: string; time: string },
  ) => (
    <fieldset className="grid content-start gap-1.5">
      <legend className="caps mb-1.5">{label}</legend>
      <div className="flex gap-2">
        <input
          type="date"
          name={day}
          aria-label={`${label}, day`}
          defaultValue={now?.day}
          required
          className="field"
        />
        <input
          type="time"
          name={time}
          aria-label={`${label}, time`}
          defaultValue={now?.time}
          required
          className="field w-32"
        />
      </div>
    </fieldset>
  );

  return (
    <SendForm
      to={event ? `/api/admin/events/${event.id}` : '/api/admin/events'}
      method={event ? 'PUT' : 'POST'}
      submit={event ? 'Save' : 'Put it on the list'}
      className="grid gap-5 p-4 sm:p-6"
    >
      {text('name', 'Name', 120, true)}
      <div className="grid gap-5 sm:grid-cols-3">
        {text('venue', 'Venue', 120)}
        {text('city', 'City', 80, true)}
        {text('country', 'Country', 80, true)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {moment('startsOn', 'opens', 'Opens', opens)}
        {moment('endsOn', 'closes', 'Closes', closes)}
        <Field label="On the clock in">
          {(ids) => <ZoneSelect {...ids} zones={timeZones()} saved={event?.timeZone} />}
        </Field>
        {text('website', 'Their site', 200)}
      </div>
      <Field label="What it is like">
        {(ids) => (
          <textarea
            {...ids}
            name="description"
            defaultValue={event?.description ?? ''}
            rows={6}
            maxLength={4000}
            className="field"
          />
        )}
      </Field>
    </SendForm>
  );
}
