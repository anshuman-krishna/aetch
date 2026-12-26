import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { db } from './db';
import { env } from './env';
import { HttpError } from './route';
import type { Me } from './session';
import { base32, matchingStep, newSecret, otpauthUri } from './totp';

const RECOVERY_CODES = 10;

const key = (use: string) =>
  Buffer.from(hkdfSync('sha256', env().AUTH_SECRET, '', `aetch ${use}`, 32));

/** The secret has to be read back to check codes, so it is encrypted rather than hashed. */
export function seal(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key('totp'), iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function unseal(sealed: string): string {
  const bytes = Buffer.from(sealed, 'base64url');
  const cipher = createDecipheriv('aes-256-gcm', key('totp'), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}

const digest = (code: string) =>
  createHmac('sha256', key('recovery'))
    .update(code.toUpperCase().replace(/[^A-Z2-7]/g, ''))
    .digest('base64url');

function freshCodes() {
  const codes = Array.from({ length: RECOVERY_CODES }, () =>
    base32(randomBytes(10)).replace(/^(.{4})(.{4})(.{4})(.{4})$/, '$1-$2-$3-$4'),
  );
  return { codes, digests: codes.map(digest) };
}

/** Starts setting it up. The secret does nothing until a code made from it comes back. */
export async function beginTwoFactor(me: Me) {
  const secret = newSecret();
  const { count } = await db.user.updateMany({
    where: { id: me.id, totpEnabledAt: null },
    data: { totpSecret: seal(secret), totpLastStep: null },
  });
  // swapping the secret of a working setup would let a borrowed session take it over
  if (!count) throw new HttpError(409, 'two-factor is already on');
  return { secret, uri: otpauthUri(secret, me.email) };
}

export async function confirmTwoFactor(me: Me, code: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (user.totpEnabledAt || !user.totpSecret) throw new HttpError(409, 'start the setup again');
  const step = matchingStep(unseal(user.totpSecret), code);
  if (step === null) throw new HttpError(400, 'that code does not match, try the next one');

  const { codes, digests } = freshCodes();
  await db.$transaction([
    db.user.update({
      where: { id: me.id },
      data: { totpEnabledAt: new Date(), totpLastStep: step, recoveryCodes: digests },
    }),
    db.session.update({ where: { id: me.sessionId }, data: { twoFactorAt: new Date() } }),
  ]);
  return codes;
}

/** Spends a code from the app, or a recovery code. Each one is good for one use. */
async function spend(userId: string, code: string): Promise<boolean> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { totpSecret: true, totpEnabledAt: true },
  });
  if (!user.totpSecret || !user.totpEnabledAt) return false;

  const step = matchingStep(unseal(user.totpSecret), code.replace(/\s/g, ''));
  if (step !== null) {
    const { count } = await db.user.updateMany({
      where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    });
    return count === 1;
  }
  const hash = digest(code);
  const spent = await db.$executeRaw`
    UPDATE "User" SET "recoveryCodes" = array_remove("recoveryCodes", ${hash})
    WHERE id = ${userId} AND ${hash} = ANY("recoveryCodes")`;
  return spent === 1;
}

const wrongCode = () => new HttpError(400, 'that code is wrong or already used');

/** Asks whoever has a second step for it once more, before something that cannot be undone. */
export async function askAgain(me: Me, code: string | null | undefined) {
  if (me.twoFactor !== 'off' && !(code && (await spend(me.id, code)))) throw wrongCode();
}

export async function passTwoFactor(me: Me, code: string) {
  if (!(await spend(me.id, code))) throw wrongCode();
  await db.session.update({ where: { id: me.sessionId }, data: { twoFactorAt: new Date() } });
}

export async function endTwoFactor(me: Me, code: string) {
  if (!(await spend(me.id, code))) throw wrongCode();
  await db.user.update({
    where: { id: me.id },
    data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: [] },
  });
}

export async function renewRecoveryCodes(me: Me, code: string) {
  if (!(await spend(me.id, code))) throw wrongCode();
  const { codes, digests } = freshCodes();
  await db.user.update({ where: { id: me.id }, data: { recoveryCodes: digests } });
  return codes;
}
