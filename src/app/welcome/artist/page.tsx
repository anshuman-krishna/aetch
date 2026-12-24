import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireViewer } from '@/server/viewer';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { ArtistFields } from '../../studio/artist-fields';

export const metadata: Metadata = { title: 'Open your artist page' };

export default async function WelcomeArtist() {
  const me = await requireViewer('/welcome/artist');
  if (me.artist) redirect('/studio/flash');
  return (
    <Page
      narrow
      title="Your artist page"
      note="Hang up flash people can try on, and take bookings that cannot collide."
    >
      <SendForm to="/api/artist" submit="Open the page" className="grid gap-6 p-4 sm:p-6">
        <ArtistFields name={me.name ?? undefined} />
      </SendForm>
    </Page>
  );
}
