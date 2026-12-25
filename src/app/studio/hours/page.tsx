import type { Metadata } from 'next';
import { placeOf, sayDay } from '@/lib/dates';
import { daysOffOf } from '@/server/bookings';
import { db } from '@/server/db';
import { requireArtist } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { Week } from './week';

export const metadata: Metadata = { title: 'Your hours' };

export default async function HoursPage() {
  const me = await requireArtist('/studio/hours');
  const [artist, daysOff] = await Promise.all([
    db.artist.findUniqueOrThrow({
      where: { id: me.artist.id },
      select: { timeZone: true, takingBookings: true, hours: true },
    }),
    daysOffOf(me.artist.id),
  ]);

  return (
    <Page
      title="Your hours"
      note={`On the clock in ${placeOf(artist.timeZone)}. People can only ask for times inside them.`}
    >
      {!artist.takingBookings && (
        <p className="border-b border-ink px-4 py-3 text-red sm:px-6">
          Your books are closed, so nobody can ask for a time. Open them on your page.
        </p>
      )}
      <div className="grid lg:grid-cols-2">
        <section aria-labelledby="week" className="p-4 sm:p-6">
          <h2 id="week" className="mb-4 text-xl font-semibold">
            A normal week
          </h2>
          <Week hours={artist.hours} />
        </section>
        <section
          aria-labelledby="off"
          className="grid content-start gap-5 border-ink p-4 max-lg:border-t sm:p-6 lg:border-l"
        >
          <h2 id="off" className="text-xl font-semibold">
            Days off
          </h2>
          {daysOff.length > 0 && (
            <ul className="divide-y divide-hair border-y border-hair">
              {daysOff.map(({ id, startsOn, endsOn, note, booked }) => {
                const [from, to] = [sayDay(startsOn, 'UTC'), sayDay(endsOn, 'UTC')];
                return (
                  <li key={id} className="flex items-center justify-between gap-4 py-2">
                    <p>
                      {from === to ? from : `${from} to ${to}`}
                      {note && <span className="text-soft">, {note}</span>}
                      {booked > 0 && (
                        <span className="block text-sm text-red">
                          {booked === 1 ? 'One booking' : `${booked} bookings`} in here still{' '}
                          {booked === 1 ? 'stands' : 'stand'}.
                        </span>
                      )}
                    </p>
                    <SendForm
                      to={`/api/artist/time-off/${id}`}
                      method="DELETE"
                      submit="Remove"
                      look="line"
                      className=""
                    />
                  </li>
                );
              })}
            </ul>
          )}
          <SendForm to="/api/artist/time-off" submit="Take them off" done="noted" clear>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="First day">
                {(ids) => <input {...ids} type="date" name="startsOn" required className="field" />}
              </Field>
              <Field label="Last day">
                {(ids) => <input {...ids} type="date" name="endsOn" required className="field" />}
              </Field>
            </div>
            <Field label="What for" hint="Only you see this.">
              {(ids) => <input {...ids} name="note" maxLength={120} className="field" />}
            </Field>
          </SendForm>
        </section>
      </div>
    </Page>
  );
}
