import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

// not 3000: a dev server that happens to run there would be taken for the one of the tests
export const port = Number(process.env.PORT ?? 3100);
export const smtpPort = port + 1;
export const drawingPort = port + 2;
export const databaseUrl =
  process.env.E2E_DATABASE_URL ?? 'postgresql://aetch:aetch@localhost:5433/aetch_e2e';
// not in test-results: playwright empties that, also while a server started by hand is using it
export const files = '.data/e2e/files';
export const mailbox = '.data/e2e/mail';

export async function sql<T extends object>(query: string, values: unknown[] = []): Promise<T[]> {
  const client = new Client(databaseUrl);
  await client.connect();
  try {
    return (await client.query(query, values)).rows;
  } finally {
    await client.end();
  }
}

/** The latest letter to somebody, once it has arrived. */
export async function letterTo(address: string): Promise<string> {
  let text = '';
  await expect(async () => {
    text = await readFile(`${mailbox}/${address}`, 'utf8');
  }).toPass({ timeout: 10_000 });
  return text;
}

/** Signs a browser in as somebody from the seed. */
export async function signIn(context: BrowserContext, username: string) {
  const token = randomBytes(24).toString('hex');
  const digest = createHash('sha256').update(token).digest('hex');
  await sql(
    `INSERT INTO "Session" ("id", "sessionToken", "userId", "expires", "twoFactorAt")
     SELECT 'c' || substr(md5(random()::text), 1, 24), $1, "id", now() + interval '1 day', now()
     FROM "User" WHERE "username" = $2`,
    [digest, username],
  );
  await context.addCookies([{ name: 'aetch', value: token, domain: 'localhost', path: '/' }]);
}

interface Fixtures {
  /** Makes this browser somebody from the seed. */
  be: (username: string) => Promise<void>;
  /** Fails the test when the page logged an error or the content policy blocked something. */
  quiet: void;
}

export const test = base.extend<Fixtures>({
  be: async ({ context }, provide) => {
    await provide((username) => signIn(context, username));
  },
  quiet: [
    async ({ page }, provide) => {
      const said: string[] = [];
      page.on('console', (message) => {
        // a refused request is reported by the browser itself; tests look at the answer instead
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource'))
          said.push(message.text());
      });
      page.on('pageerror', (err) => said.push(err.message));
      await provide();
      expect(said).toEqual([]);
    },
    { auto: true },
  ],
});

/** Not against `innerWidth`: a phone zooms out until everything fits, and that grows with it. */
export async function hasNoOverflow(page: Page) {
  const wider = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(wider).toBeLessThanOrEqual(0);
}

/** One heading, nothing that sticks out sideways, and nothing axe has to say about it. */
export async function readsWell(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await hasNoOverflow(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html.slice(0, 160))]),
  ).toEqual([]);
}

export { expect };
