import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createWebServer } from 'node:http';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { Client } from 'pg';
import sharp from 'sharp';
import { databaseUrl, drawingPort, files, mailbox, port, smtpPort } from './world';

/**
 * What the browser tests run against, in one process: a fresh database with the seed in it, a
 * mail server that keeps what it gets, an image service that draws circles, and the production
 * build.
 */

const { resolve } = createRequire(import.meta.url);

const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'production',
  APP_URL: `http://localhost:${port}`,
  DATABASE_URL: databaseUrl,
  AUTH_SECRET: 'only for the browser tests, long enough to pass',
  SMTP_URL: `smtp://localhost:${smtpPort}`,
  STORAGE_DIR: files,
  LOG_LEVEL: 'error',
  OPENAI_API_KEY: 'only for the browser tests',
  OPENAI_BASE_URL: `http://localhost:${drawingPort}/v1`,
};

async function freshDatabase() {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  // it is dropped first, so refuse anything that could be somebody's data
  if (!/^\w*e2e\w*$/.test(name)) throw new Error(`E2E_DATABASE_URL has to name an e2e database`);
  url.pathname = '/postgres';
  const client = new Client(url.href);
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${name}`);
  await client.end();

  const node = (...args: string[]) =>
    execFileSync(process.execPath, args, { env, stdio: ['ignore', 'ignore', 'inherit'] });
  node(resolve('prisma/build/index.js'), 'migrate', 'deploy');
  node(resolve('tsx/cli'), 'prisma/seed.ts', '--force');
}

const unquote = (text: string) =>
  Buffer.from(
    text.replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))),
    'latin1',
  ).toString();

/** A letter the way somebody reads it: what the mailer folded and escaped is undone. */
function readable(letter: string): string {
  const end = letter.indexOf('\r\n\r\n');
  const head = letter
    .slice(0, end)
    .replace(/\?=\s+=\?UTF-8\?Q\?/gi, '')
    .replace(/=\?UTF-8\?Q\?(.*?)\?=/gi, (_, words) => unquote(words.replaceAll('_', ' ')));
  const body = letter.slice(end);
  return head + (/quoted-printable/i.test(head) ? unquote(body.replace(/=\r\n/g, '')) : body);
}

/** Says yes to everything and writes each letter to a file named after whom it is for. */
function mailServer() {
  createServer((socket) => {
    let to = '';
    let letter: string | null = null;
    const say = (line: string) => socket.write(`${line}\r\n`);
    say('220 mailbox');
    socket.setEncoding('utf8');
    socket.on('error', () => {});
    socket.on('data', (chunk: string) => {
      if (letter !== null) {
        letter += chunk;
        if (!letter.endsWith('\r\n.\r\n')) return;
        writeFileSync(`${mailbox}/${to}`, readable(letter));
        letter = null;
        return say('250 kept');
      }
      for (const line of chunk.split('\r\n').filter(Boolean)) {
        if (/^RCPT TO:/i.test(line)) to = line.match(/<(.+?)>/)![1];
        if (/^DATA/i.test(line)) {
          letter = '';
          say('354 go on');
        } else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n');
        else say('250 ok');
      }
    });
  }).listen(smtpPort);
}

/** Draws a circle whatever it is asked for, and turns down everything about swans. */
async function imageService() {
  const circle = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
    <rect width="600" height="600" fill="#fff"/>
    <circle cx="300" cy="300" r="180" fill="none" stroke="#111" stroke-width="24"/></svg>`;
  const b64_json = (await sharp(Buffer.from(circle)).png().toBuffer()).toString('base64');
  createWebServer((req, res) => {
    let asked = '';
    req.on('data', (chunk) => (asked += chunk));
    req.on('end', () => {
      const no = /swan/i.test(asked);
      res.writeHead(no ? 400 : 200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(no ? { error: { code: 'moderation_blocked' } } : { data: [{ b64_json }] }),
      );
    });
  }).listen(drawingPort);
}

for (const dir of [files, mailbox]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}
await freshDatabase();
mailServer();
await imageService();
const next = spawn(process.execPath, [resolve('next/dist/bin/next'), 'start', '-p', String(port)], {
  env,
  stdio: 'inherit',
});
next.on('exit', (code) => process.exit(code ?? 0));
