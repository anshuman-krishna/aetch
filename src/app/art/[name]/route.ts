import { z } from 'zod';
import { drawings, type DrawingName } from '@/flash-art';
import { toSvg } from '@/flash-art/kit';
import { route } from '@/server/route';

const names = Object.keys(drawings) as [DrawingName, ...DrawingName[]];
const params = z.object({
  name: z
    .string()
    .transform((file) => file.replace(/\.svg$/, ''))
    .pipe(z.enum(names)),
});

const drawn = new Map<DrawingName, string>();

/** The house flash, for the front page and for trying things on before there are any artists. */
export const GET = route({ who: 'anyone', limit: false, params }, ({ params: { name } }) => {
  if (!drawn.has(name)) drawn.set(name, toSvg(drawings[name](), '#ffffff'));
  return new Response(drawn.get(name), {
    headers: {
      'content-type': 'image/svg+xml',
      'cache-control': 'public, max-age=86400, stale-while-revalidate=604800',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});
