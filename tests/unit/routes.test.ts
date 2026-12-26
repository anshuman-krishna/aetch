import { readdirSync } from 'node:fs';

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

const files = readdirSync('src/app', { recursive: true, encoding: 'utf8' })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /(^|\/)route(\.dev)?\.tsx?$/.test(file))
  .sort();

async function handlers(file: string) {
  const exported = await import(`@/app/${file}`);
  return Object.entries(exported).filter(([name]) => METHODS.includes(name)) as [
    string,
    { who?: string },
  ][];
}

test.each(files)('every handler in %s goes through route()', async (file) => {
  const found = await handlers(file);
  expect(found.length).toBeGreaterThan(0);
  for (const [, handler] of found) expect(handler.who).toEqual(expect.any(String));
});

// opening something up to more people should show up in a diff
test('who may call what', async () => {
  const table = [];
  for (const file of files) {
    const path = `/${file.replace(/\/?route(\.dev)?\.tsx?$/, '')}`;
    for (const [method, { who }] of await handlers(file)) table.push(`${method} ${path}: ${who}`);
  }
  expect(table).toMatchInlineSnapshot(`
    [
      "DELETE /api/admin/events/[id]: admin",
      "PUT /api/admin/events/[id]: admin",
      "POST /api/admin/events: admin",
      "PATCH /api/admin/people/[id]: admin",
      "POST /api/admin/verdicts: admin",
      "PUT /api/artist/hours: artist",
      "PATCH /api/artist: artist",
      "POST /api/artist: member",
      "DELETE /api/artist/shops/[id]: artist",
      "PUT /api/artist/shops/[id]: artist",
      "DELETE /api/artist/time-off/[id]: artist",
      "POST /api/artist/time-off: artist",
      "GET /api/artists/[slug]/slots: anyone",
      "GET /api/auth/callback/[provider]: anyone",
      "GET /api/bookings/[id]/calendar: member",
      "POST /api/bookings/[id]/review: member",
      "PATCH /api/bookings/[id]: member",
      "POST /api/bookings: member",
      "DELETE /api/comments/[id]: member",
      "GET /api/cron/tidy: cron",
      "DELETE /api/designs/[id]/pin: member",
      "PUT /api/designs/[id]/pin: member",
      "DELETE /api/designs/[id]: artist",
      "PATCH /api/designs/[id]: artist",
      "POST /api/designs: artist",
      "POST /api/dev/sign-in: anyone",
      "DELETE /api/drawings/[id]: member",
      "POST /api/drawings: member",
      "PUT /api/events/[slug]/answer: member",
      "GET /api/events/[slug]/calendar: anyone",
      "GET /api/find: anyone",
      "GET /api/live: member",
      "DELETE /api/me/picture: member",
      "PUT /api/me/picture: member",
      "DELETE /api/me: member",
      "PATCH /api/me: newcomer",
      "DELETE /api/me/sessions: newcomer",
      "POST /api/me/two-factor/recovery: member",
      "DELETE /api/me/two-factor: member",
      "POST /api/me/two-factor: member",
      "PUT /api/me/two-factor: member",
      "POST /api/messages/[username]/read: member",
      "POST /api/messages/[username]: member",
      "POST /api/notices/seen: member",
      "DELETE /api/people/[username]/block: member",
      "PUT /api/people/[username]/block: member",
      "DELETE /api/people/[username]/follow: member",
      "PUT /api/people/[username]/follow: member",
      "POST /api/posts/[id]/comments: member",
      "DELETE /api/posts/[id]/like: member",
      "PUT /api/posts/[id]/like: member",
      "DELETE /api/posts/[id]: member",
      "POST /api/posts: member",
      "POST /api/reports: member",
      "DELETE /api/sheets/[id]/items: member",
      "PUT /api/sheets/[id]/items: member",
      "DELETE /api/sheets/[id]: member",
      "PATCH /api/sheets/[id]: member",
      "POST /api/sheets: member",
      "PATCH /api/shop: shop",
      "POST /api/shop: member",
      "DELETE /api/shop/team/[id]: shop",
      "PATCH /api/shop/team/[id]: shop",
      "POST /api/shop/team: shop",
      "POST /api/sign-in/code: session",
      "POST /api/sign-in/google: anyone",
      "POST /api/sign-in: anyone",
      "POST /api/sign-out: session",
      "DELETE /api/try-ons/[id]: member",
      "POST /api/try-ons: member",
      "GET /art/[name]: anyone",
      "GET /files/[kind]/[id]/[size]: anyone",
      "GET /robots.txt: anyone",
      "GET /sitemap.xml: anyone",
    ]
  `);
});
