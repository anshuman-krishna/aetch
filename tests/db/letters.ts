import type { Mail } from '@/server/mail';

/*
 * Stands in for the mail module and for `after`, which only works inside a running next:
 *   jest.mock('next/server', () => jest.requireActual('./letters'));
 *   jest.mock('@/server/mail', () => jest.requireActual('./letters'));
 */
const work: Promise<unknown>[] = [];
const sent: Mail[] = [];

export const after = (task: () => Promise<unknown>) => void work.push(task());
export const sendMail = async (mail: Mail) => void sent.push(mail);

/** The letters since the last time this was asked, once everything put off until later is done. */
export async function letters() {
  await Promise.all(work.splice(0));
  return sent.splice(0);
}
