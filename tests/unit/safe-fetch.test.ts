import type { lookup } from 'node:dns';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fetchPage, isPublic } from '@/server/safe-fetch';

test.each([
  '127.0.0.1',
  '10.1.2.3',
  '172.31.0.1',
  '192.168.1.10',
  '169.254.169.254',
  '100.64.0.1',
  '0.0.0.0',
  '224.0.0.1',
  '255.255.255.255',
  '::1',
  '::',
  'fe80::1',
  'fd00::1',
  'ff02::1',
  '::ffff:127.0.0.1',
  '::ffff:7f00:1',
  '64:ff9b::7f00:1',
  '2002:7f00:1::',
  '2001:db8::1',
  'nonsense',
])('%s is not public', (address) => {
  expect(isPublic(address)).toBe(false);
});

test.each(['1.1.1.1', '93.184.215.14', '2606:4700:4700::1111'])('%s is public', (address) => {
  expect(isPublic(address)).toBe(true);
});

describe('fetchPage', () => {
  let server: Server;
  let hits: string[];
  let answer: RequestListener;

  beforeEach(async () => {
    hits = [];
    answer = (_, res) => res.setHeader('content-type', 'text/html').end('<title>hello</title>');
    server = createServer((req, res) => {
      hits.push(req.url ?? '');
      answer(req, res);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  });
  afterEach(() => new Promise((done) => server.close(done)));

  const here = (path = '/') => `http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`;
  const allow = () => true;
  const resolvesTo = (...answers: string[]) => {
    let turn = 0;
    return ((_host: string, _options: object, done: (err: null, found: object[]) => void) =>
      done(null, [
        { address: answers[Math.min(turn++, answers.length - 1)], family: 4 },
      ])) as unknown as typeof lookup;
  };

  test('reads a page', async () => {
    expect(await fetchPage(here(), { allow })).toBe('<title>hello</title>');
  });

  test.each(['file:///etc/passwd', 'ftp://example.test/', 'gopher://example.test/'])(
    'refuses %s',
    async (url) => {
      await expect(fetchPage(url)).rejects.toThrow('not a web link');
    },
  );

  test('never connects to a private address, however it is written', async () => {
    const { port } = server.address() as AddressInfo;
    for (const host of ['127.0.0.1', '[::ffff:7f00:1]', '2130706433', '0x7f.1', 'localhost'])
      await expect(fetchPage(`http://${host}:${port}/`)).rejects.toThrow('not public');
    expect(hits).toEqual([]);
  });

  test('refuses other ports even on a public address', async () => {
    await expect(fetchPage('http://1.1.1.1:6379/')).rejects.toThrow('not public');
  });

  test('a name that turns private when it is dialled is caught there', async () => {
    await expect(
      fetchPage('http://rebind.example.test/', { resolve: resolvesTo('127.0.0.1') }),
    ).rejects.toThrow('not public');
    expect(hits).toEqual([]);
  });

  test('checks every redirect', async () => {
    answer = (_, res) => res.writeHead(302, { location: 'http://169.254.169.254/latest' }).end();
    const { port } = server.address() as AddressInfo;
    await expect(
      fetchPage(here(), { allow: (address, at) => address === '127.0.0.1' && at === port }),
    ).rejects.toThrow('not public');
    expect(hits).toEqual(['/']);
  });

  test('gives up on a loop', async () => {
    answer = (_, res) => res.writeHead(302, { location: '/again' }).end();
    await expect(fetchPage(here(), { allow })).rejects.toThrow('round in circles');
    expect(hits).toHaveLength(4);
  });

  test('refuses anything that is not html', async () => {
    answer = (_, res) => res.setHeader('content-type', 'application/pdf').end('%PDF');
    await expect(fetchPage(here(), { allow })).rejects.toThrow('not a page');
  });

  test('stops reading an endless page', async () => {
    answer = (_, res) => {
      res.setHeader('content-type', 'text/html');
      const pour = () => {
        while (!res.destroyed && res.write('x'.repeat(65536)));
        if (!res.destroyed) res.once('drain', pour);
      };
      pour();
    };
    expect(await fetchPage(here(), { allow })).toHaveLength(512 * 1024);
  });
});
