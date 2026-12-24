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
      "GET /api/auth/callback/[provider]: anyone",
      "POST /api/dev/sign-in: anyone",
      "PATCH /api/me: newcomer",
      "DELETE /api/me/sessions: newcomer",
      "POST /api/me/two-factor/recovery: member",
      "DELETE /api/me/two-factor: member",
      "POST /api/me/two-factor: member",
      "PUT /api/me/two-factor: member",
      "POST /api/sign-in/code: session",
      "POST /api/sign-in/google: anyone",
      "POST /api/sign-in: anyone",
      "POST /api/sign-out: session",
      "GET /art/[name]: anyone",
      "GET /files/[kind]/[id]/[size]: anyone",
    ]
  `);
});
