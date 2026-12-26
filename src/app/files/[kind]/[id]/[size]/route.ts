import { z } from 'zod';
import { mayLook } from '@/server/bookings';
import { db } from '@/server/db';
import { kinds, type Kind } from '@/server/pictures';
import { notFound, route } from '@/server/route';
import type { Me } from '@/server/session';
import { load } from '@/server/storage';

const params = z
  .object({
    kind: z.enum(Object.keys(kinds) as [Kind, ...Kind[]]),
    id: z.string().regex(/^[a-z0-9]{10,40}$/),
    size: z.string(),
  })
  .refine(({ kind, size }) => (kinds[kind] as readonly string[]).includes(size));

/** Pictures of somebody's own body or ideas: theirs, and for a while the artist's they sent one to. */
async function mayOpen(kind: Kind, imageKey: string, me: Me | null): Promise<boolean> {
  if (kind !== 'tryons' && kind !== 'drawings') return true;
  if (!me || me.twoFactor === 'needed') return false;
  if (kind === 'drawings')
    return !!(await db.drawing.findFirst({ where: { imageKey, userId: me.id } }));
  return !!(await db.tryOn.findFirst({
    where: {
      imageKey,
      OR: [{ userId: me.id }, { booking: { artist: { userId: me.id }, ...mayLook() } }],
    },
  }));
}

// a wall page asks for dozens of these, and counting each one would cost more than serving it
export const GET = route({ who: 'anyone', limit: false, params }, async ({ me, params }) => {
  const { kind, id, size } = params;
  const open = await mayOpen(kind, `${kind}/${id}`, me);
  const bytes = open && (await load(`${kind}/${id}/${size}.webp`));
  // the same answer for "not yours" and "not there"
  if (!bytes) throw notFound('that picture');
  // what can be taken back must not stay behind in somebody's browser
  const isPrivate = kind === 'tryons' || kind === 'drawings';
  return new Response(bytes, {
    headers: {
      'content-type': 'image/webp',
      'cache-control': isPrivate ? 'private, no-store' : 'public, max-age=31536000, immutable',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});
