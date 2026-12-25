import { after } from 'next/server';
import { log } from './log';

/** Work nobody has to wait for. When it fails we hear about it, and the caller does not. */
export function later(what: string, work: () => Promise<unknown>) {
  after(() => work().catch((err) => log.error({ err }, `${what} failed`)));
}
