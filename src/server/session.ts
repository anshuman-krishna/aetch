import { createHash } from 'node:crypto';
import { db } from './db';
import { env } from './env';

export interface Me {
  id: string;
  sessionId: string;
  email: string;
  name: string | null;
  username: string | null;
  image: string | null;
  isAdmin: boolean;
  artist: { id: string; slug: string } | null;
  shop: { id: string; slug: string } | null;
  /** 'needed' means the password-equivalent step passed but the code has not been given yet */
  twoFactor: 'off' | 'needed' | 'passed';
}

export const SESSION_DAYS = 30;

/** Only the digest is stored, so a leaked database does not hand out working sessions. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookie() {
  const secure = env().APP_URL.startsWith('https:');
  return {
    name: secure ? '__Host-aetch' : 'aetch',
    options: { httpOnly: true, sameSite: 'lax', path: '/', secure } as const,
  };
}

/** Makes the browser forget it. */
export function noCookie() {
  const { name, options } = sessionCookie();
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${options.secure ? '; Secure' : ''}`;
}

function readCookie(header: string | null, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    // taken as it comes: our tokens need no decoding, and decoding a stray % would throw
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** Who a cookie header belongs to, or null. Expired sessions and suspended people are nobody. */
export async function sessionFrom(cookies: string | null): Promise<Me | null> {
  const token = readCookie(cookies, sessionCookie().name);
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { sessionToken: hashToken(token) },
    select: {
      id: true,
      expires: true,
      twoFactorAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          username: true,
          image: true,
          isAdmin: true,
          suspendedAt: true,
          totpEnabledAt: true,
          artist: { select: { id: true, slug: true } },
          shop: { select: { id: true, slug: true } },
        },
      },
    },
  });
  if (!session) return null;
  const { suspendedAt, totpEnabledAt, ...user } = session.user;
  if (session.expires <= new Date() || suspendedAt) return null;
  return {
    ...user,
    sessionId: session.id,
    twoFactor: !totpEnabledAt ? 'off' : session.twoFactorAt ? 'passed' : 'needed',
  };
}
