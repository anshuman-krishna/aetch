import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireViewer } from '@/server/viewer';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { ShopFields } from '../../studio/shop-fields';

export const metadata: Metadata = { title: 'Open a page for your shop' };

export default async function WelcomeShop() {
  const me = await requireViewer('/welcome/shop');
  if (me.shop) redirect('/studio/shop');
  return (
    <Page
      narrow
      title="Your shop"
      note="A pin on the map, and everybody who works there on one page."
    >
      <SendForm to="/api/shop" submit="Open the page" className="grid gap-6 p-4 sm:p-6">
        <ShopFields />
      </SendForm>
    </Page>
  );
}
