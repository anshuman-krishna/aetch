import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';

const say = (text) => console.log(`\n> ${text}`);
const stop = (text) => {
  console.error(`\n${text}`);
  process.exit(1);
};

const { engines } = JSON.parse(readFileSync('package.json', 'utf8'));
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12))
  stop(`this needs node ${engines.node}, you have ${process.versions.node}`);

if (existsSync('.env')) say('keeping your .env');
else {
  const secret = randomBytes(33).toString('base64');
  const example = readFileSync('.env.example', 'utf8');
  writeFileSync('.env', example.replace(/^AUTH_SECRET=$/m, `AUTH_SECRET=${secret}`));
  say('wrote .env');
}
process.loadEnvFile();

const url = new URL(process.env.DATABASE_URL || stop('DATABASE_URL is empty in .env'));
const port = Number(url.port || 5432);

const answers = () =>
  new Promise((done) => {
    const socket = connect({ host: url.hostname, port, timeout: 1000 });
    const finish = (ok) => () => (socket.destroy(), done(ok));
    socket.on('connect', finish(true)).on('error', finish(false)).on('timeout', finish(false));
  });

if (!(await answers())) {
  if (port !== 5433 || url.hostname !== 'localhost')
    stop(`nothing answers at ${url.host}, which is where DATABASE_URL points`);
  say('starting postgres in docker');
  const docker = spawnSync('docker', ['compose', 'up', '-d', '--wait', 'db'], { stdio: 'inherit' });
  if (docker.status !== 0)
    stop(
      'docker did not start it. start docker and run this again, or point DATABASE_URL in .env at\nany postgres you have (15 or newer, on a role that may create extensions).',
    );
}

const prisma = createRequire(import.meta.url).resolve('prisma/build/index.js');
const run = (...args) => execFileSync(process.execPath, [prisma, ...args], { stdio: 'inherit' });

say('creating the tables');
run('migrate', 'deploy');
say('filling them with a small made-up world, this takes a moment');
run('db', 'seed');

console.log(`
ready. start it with

  npm run dev

then open ${process.env.APP_URL}/sign-in/dev and walk in as anybody.`);
