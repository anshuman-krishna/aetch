import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { log } from '@/server/log';
import { discard, load, store } from '@/server/storage';

const KEY = 'designs/0123456789abcdef/full.webp';

/** Just enough of a bucket. What it holds under a key can also be the refusal it answers with. */
const held = new Map<string, Buffer | { status: number; code?: string }>();
let server: Server;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const key = new URL(req.url!, 'http://bucket').pathname.replace('/flash/', '');
    const there = held.get(key);
    if (there && 'status' in there)
      return res
        .writeHead(there.status)
        .end(there.code && `<?xml version="1.0"?><Error><Code>${there.code}</Code></Error>`);
    if (req.method === 'PUT') held.set(key, Buffer.concat(chunks));
    if (req.method === 'DELETE') held.delete(key);
    if (req.method === 'GET') return res.writeHead(there ? 200 : 404).end(there);
    res.end();
  }).listen(0, '127.0.0.1');
  await new Promise((up) => server.once('listening', up));
  Object.assign(process.env, {
    S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    S3_BUCKET: 'flash',
    S3_ACCESS_KEY: 'key',
    S3_SECRET_KEY: 'secret',
  });
});
afterAll(() => server.close());
beforeEach(() => held.clear());

test('a picture goes into the bucket, comes back out, and can be thrown away', async () => {
  await store(KEY, new Uint8Array([1, 2, 3]));
  expect(await load(KEY)).toEqual(new Uint8Array([1, 2, 3]));
  await discard(KEY);
  expect(await load(KEY)).toBeNull();
  await expect(discard(KEY)).resolves.toBeUndefined();
});

test('a denied picture is a missing one, with a word in the log', async () => {
  const warn = jest.spyOn(log, 'warn');
  held.set(KEY, { status: 403, code: 'AccessDenied' });
  expect(await load(KEY)).toBeNull();
  expect(warn).toHaveBeenCalledWith({ key: KEY }, expect.stringContaining('denied'));
});

test.each([
  [403, 'SignatureDoesNotMatch'],
  [403, undefined],
  [503, 'SlowDown'],
])('%i %s is our problem and not a missing picture', async (status, code) => {
  held.set(KEY, { status, code });
  await expect(load(KEY)).rejects.toThrow(`said ${status}`);
  await expect(store(KEY, new Uint8Array(1))).rejects.toThrow(code ?? 'no reason given');
  await expect(discard(KEY)).rejects.toThrow(`said ${status}`);
});

test.each(['../../etc/passwd', 'designs/short/full.webp', 'designs/0123456789abcdef/full.svg'])(
  'nothing outside our own kind of key is touched: %s',
  async (key) => {
    await expect(load(key)).rejects.toThrow('not a storage key');
    await expect(store(key, new Uint8Array(1))).rejects.toThrow('not a storage key');
    await expect(discard(key)).rejects.toThrow('not a storage key');
  },
);
