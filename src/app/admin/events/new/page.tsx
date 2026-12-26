import type { Metadata } from 'next';
import { requireAdmin } from '@/server/viewer';
import { Page } from '@/ui/page';
import { EventForm } from '../event-form';

export const metadata: Metadata = { title: 'Another convention' };

export default async function NewEvent() {
  await requireAdmin('/admin/events/new');
  return (
    <Page narrow title="Another convention">
      <EventForm />
    </Page>
  );
}
