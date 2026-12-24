import { lookup } from 'node:dns';
import { request as http, type IncomingMessage } from 'node:http';
import { request as https } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const MAX_BYTES = 512 * 1024;
const MAX_HOPS = 3;
const TIMEOUT_MS = 5000;

// https://www.iana.org/assignments/iana-ipv4-special-registry and its ipv6 sibling
const closed = new BlockList();
for (const range of [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/3',
]) {
  const [net, bits] = range.split('/');
  closed.addSubnet(net, Number(bits), 'ipv4');
}
// inside 2000::/3, but tunnels to ipv4 addresses or documentation
for (const range of ['2001::/23', '2001:db8::/32', '2002::/16', '3fff::/20']) {
  const [net, bits] = range.split('/');
  closed.addSubnet(net, Number(bits), 'ipv6');
}
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

/** True only for addresses on the open internet. */
export function isPublic(address: string): boolean {
  if (isIP(address) === 4) return !closed.check(address, 'ipv4');
  return globalV6.check(address, 'ipv6') && !closed.check(address, 'ipv6');
}

type Allow = (address: string, port: number) => boolean;

const openWeb: Allow = (address, port) => (port === 80 || port === 443) && isPublic(address);

interface Guards {
  allow?: Allow;
  resolve?: typeof lookup;
}

/**
 * Fetches a page somebody else named. The address is checked inside the connection's own lookup,
 * so the address that was approved is the one that gets dialled, on every redirect.
 */
export async function fetchPage(url: string, guards: Guards = {}, hops = 0): Promise<string> {
  const target = new URL(url);
  const secure = target.protocol === 'https:';
  if (!secure && target.protocol !== 'http:') throw new Error('that is not a web link');

  const { allow = openWeb, resolve = lookup } = guards;
  const port = Number(target.port) || (secure ? 443 : 80);
  const literal = target.hostname.replace(/^\[|\]$/g, '');
  // node skips the lookup when the host already is an address
  if (isIP(literal) && !allow(literal, port)) throw new Error('that address is not public');

  const checked = ((host, options, done) =>
    resolve(host, { ...options, all: true }, (err, found) => {
      if (err) return done(err, '', 0);
      if (!found.length || !found.every(({ address }) => allow(address, port)))
        return done(new Error('that address is not public'), '', 0);
      if (options.all) return done(null, found);
      done(null, found[0].address, found[0].family);
    })) as LookupFunction;

  const res = await new Promise<IncomingMessage>((done, fail) => {
    (secure ? https : http)(target, {
      lookup: checked,
      agent: false,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: 'text/html', 'user-agent': 'aetch link preview' },
    })
      .on('response', done)
      .on('error', fail)
      .end();
  });

  const { statusCode = 0, headers } = res;
  if (statusCode >= 300 && statusCode < 400 && headers.location) {
    res.destroy();
    if (hops === MAX_HOPS) throw new Error('that link goes round in circles');
    return fetchPage(new URL(headers.location, target).href, guards, hops + 1);
  }
  if (statusCode !== 200 || !headers['content-type']?.startsWith('text/html')) {
    res.destroy();
    throw new Error('that link is not a page');
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of res as AsyncIterable<Buffer>) {
    chunks.push(chunk);
    size += chunk.length;
    // titles sit at the top, so the rest of a huge page is not worth reading
    if (size >= MAX_BYTES) break;
  }
  return Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8');
}
