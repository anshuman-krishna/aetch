import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { requireAdmin } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { EventForm } from '../event-form';

export const metadata: Metadata = { title: 'Edit a convention' };

export default async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = byId.safeParse(await params).data ?? notFound();
  await requireAdmin(`/admin/events/${id}`);
  const event = (await db.event.findUnique({ where: { id } })) ?? notFound();
  return (
    <Page
      narrow
      title={event.name}
      actions={<ButtonLink href={`/events/${event.slug}`}>See the page</ButtonLink>}
    >
      <EventForm event={event} />
      <section aria-label="Take it down" className="border-t border-ink p-4 sm:p-6">
        <SendForm to={`/api/admin/events/${id}`} method="DELETE" submit="Take it down" look="red" />
      </section>
    </Page>
  );
}
