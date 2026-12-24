import { Auth, skipCSRFCheck, type AuthConfig } from '@auth/core';
import type { Adapter } from '@auth/core/adapters';
import Google from '@auth/core/providers/google';
import type { EmailConfig } from '@auth/core/providers';
import { db, isMissing } from './db';
import { env } from './env';
import { log } from './log';
import { sendMail } from './mail';
import { hashToken, SESSION_DAYS, sessionCookie } from './session';

const LINK_MINUTES = 15;

const person = { id: true, email: true, emailVerified: true, name: true } as const;

/**
 * What the sign-in library may keep. Session tokens are stored as digests; google's tokens and
 * picture url are not stored at all, since nothing here uses them.
 */
export const adapter: Adapter = {
  createUser: ({ email, emailVerified, name }) =>
    db.user.create({ data: { email: email.toLowerCase(), emailVerified, name }, select: person }),
  getUser: (id) => db.user.findUnique({ where: { id }, select: person }),
  getUserByEmail: (email) =>
    db.user.findUnique({ where: { email: email.toLowerCase() }, select: person }),
  async getUserByAccount({ provider, providerAccountId }) {
    const account = await db.account.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
      select: { user: { select: person } },
    });
    return account?.user ?? null;
  },
  updateUser: ({ id, emailVerified }) =>
    db.user.update({ where: { id }, data: { emailVerified }, select: person }),
  async linkAccount({ userId, type, provider, providerAccountId }) {
    await db.account.create({ data: { userId, type, provider, providerAccountId } });
  },
  async createSession({ sessionToken, userId, expires }) {
    await db.session.create({ data: { sessionToken: hashToken(sessionToken), userId, expires } });
    return { sessionToken, userId, expires };
  },
  // signing in never looks at the session you already have, so it cannot tie two people together
  getSessionAndUser: async () => null,
  updateSession: async () => null,
  async deleteSession(token) {
    await db.session.deleteMany({ where: { sessionToken: hashToken(token) } });
  },
  createVerificationToken: (data) => db.verificationToken.create({ data }),
  async useVerificationToken(identifier_token) {
    try {
      // a delete hands the row to exactly one caller, which is what makes a link work once
      return await db.verificationToken.delete({ where: { identifier_token } });
    } catch (err) {
      if (isMissing(err)) return null;
      throw err;
    }
  },
};

const mailLink: EmailConfig = {
  id: 'email',
  type: 'email',
  name: 'mail',
  from: '',
  maxAge: LINK_MINUTES * 60,
  async sendVerificationRequest({ identifier, url }) {
    // the mail opens a page with a button: mail scanners follow links, and would use this one up
    const link = `${env().APP_URL}/sign-in/open${new URL(url).search}`;
    await sendMail({
      to: identifier,
      subject: 'your way into aetch',
      text: `Open this to sign in. It works once, for ${LINK_MINUTES} minutes:\n\n${link}\n\nDid not ask for it? Then nobody got in, and you can delete this.`,
    });
  },
};

function config(): AuthConfig {
  const { APP_URL, AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env();
  return {
    basePath: '/api/auth',
    secret: AUTH_SECRET,
    // safe because every request below is rebuilt on APP_URL, whatever the host header said
    trustHost: true,
    useSecureCookies: APP_URL.startsWith('https:'),
    cookies: { sessionToken: sessionCookie() },
    session: { strategy: 'database', maxAge: SESSION_DAYS * 86_400 },
    adapter,
    providers: [
      mailLink,
      ...(GOOGLE_CLIENT_ID
        ? [
            Google({
              clientId: GOOGLE_CLIENT_ID,
              clientSecret: GOOGLE_CLIENT_SECRET,
              // both ways in prove the address, so the same address is the same person
              allowDangerousEmailAccountLinking: true,
            }),
          ]
        : []),
    ],
    pages: { signIn: '/sign-in', error: '/sign-in', verifyRequest: '/sign-in' },
    callbacks: {
      async signIn({ user, account, profile }) {
        if (account?.provider === 'google' && profile?.email_verified !== true) return false;
        if (!user.email) return false;
        const known = await db.user.findUnique({
          where: { email: user.email.toLowerCase() },
          select: { suspendedAt: true },
        });
        return !known?.suspendedAt;
      },
    },
    logger: {
      error: (err) => log.warn({ kind: err.name, err: err.message }, 'sign-in failed'),
      warn: () => {},
      debug: () => {},
    },
  };
}

export type Way = 'google' | 'email';

/** Begins a sign-in and returns where to go next, along with the cookies that go with it. */
export async function startSignIn(way: Way, fields: Record<string, string>) {
  const res = await Auth(
    new Request(`${env().APP_URL}/api/auth/signin/${way}`, {
      method: 'POST',
      headers: { 'x-auth-return-redirect': '1' },
      body: new URLSearchParams(fields),
    }),
    { ...config(), skipCSRFCheck },
  );
  const { url } = (await res.json()) as { url: string };
  return {
    url,
    cookies: res.headers.getSetCookie(),
    refused: new URL(url).searchParams.has('error'),
  };
}

/** Where google and the mailed link come back to. */
export function finishSignIn(req: Request): Promise<Response> {
  const { pathname, search } = new URL(req.url);
  return Auth(new Request(env().APP_URL + pathname + search, { headers: req.headers }), config());
}
