import { env } from '@/server/env';
import { route } from '@/server/route';

/** Drawings, artists and shops want to be found. What people say to each other does not. */
export const GET = route({ who: 'anyone', limit: false }, () => {
  const text = `User-agent: *
Disallow: /api/
Disallow: /people/
Disallow: /wall

Sitemap: ${new URL('/sitemap.xml', env().APP_URL)}
`;
  return new Response(text, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'max-age=86400' },
  });
});
