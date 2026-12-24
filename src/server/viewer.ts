import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { sessionFrom, type Me } from './session';

/** The session behind this page view, even if it still owes a two-factor code or a username. */
export const session = cache(async () => sessionFrom((await headers()).get('cookie')));

/** Whoever is fully signed in, or null. */
export async function viewer(): Promise<Me | null> {
  const me = await session();
  return me?.username && me.twoFactor !== 'needed' ? me : null;
}

/** For pages behind a sign-in. `here` is where to come back to. */
export async function requireViewer(here: string): Promise<Me> {
  const me = await session();
  const back = `?next=${encodeURIComponent(here)}`;
  if (!me) redirect(`/sign-in${back}`);
  if (me.twoFactor === 'needed') redirect(`/sign-in/code${back}`);
  if (!me.username) redirect(`/welcome${back}`);
  return me;
}

export async function requireArtist(here: string) {
  const { artist, ...me } = await requireViewer(here);
  if (!artist) redirect('/welcome/artist');
  return { ...me, artist };
}

export async function requireShop(here: string) {
  const { shop, ...me } = await requireViewer(here);
  if (!shop) redirect('/welcome/shop');
  return { ...me, shop };
}

export async function requireAdmin(here: string) {
  const me = await requireViewer(here);
  if (!me.isAdmin) notFound();
  if (me.twoFactor !== 'passed') redirect('/settings/two-factor');
  return me;
}
