import { notes } from '@/app/notes/notes';
import { db } from '@/server/db';
import { env } from '@/server/env';
import { onTheWall } from '@/server/flash';
import { route } from '@/server/route';
import { live } from '@/server/shops';

const MOST = 10_000;

export const GET = route({ who: 'anyone' }, async () => {
  const newest = { orderBy: { createdAt: 'desc' }, take: MOST, select: { slug: true } } as const;
  const [designs, artists, shops, events] = await Promise.all([
    db.design.findMany({ where: onTheWall, ...newest }),
    db.artist.findMany({ where: { user: { suspendedAt: null } }, ...newest }),
    db.shop.findMany({ where: live, ...newest }),
    db.event.findMany({ where: { endsAt: { gt: new Date() } }, ...newest }),
  ]);
  const under = (path: string, found: { slug: string }[]) => [
    path,
    ...found.map(({ slug }) => `${path}/${slug}`),
  ];
  const paths = [
    '/',
    '/try-on',
    '/draw',
    ...under('/flash', designs),
    ...under('/artists', artists),
    ...under('/shops', shops),
    ...under('/events', events),
    ...under('/notes', notes),
  ];
  const urls = paths.map((path) => `<url><loc>${new URL(path, env().APP_URL)}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
    { headers: { 'content-type': 'application/xml', 'cache-control': 'max-age=3600' } },
  );
});
