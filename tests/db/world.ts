import { randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '@/server/db';
import { hashToken, sessionCookie } from '@/server/session';

let count = 0;

export function aPerson(data: Partial<Prisma.UserCreateInput> = {}) {
  const n = ++count;
  return db.user.create({
    data: {
      email: `person${n}@example.test`,
      username: `person${n}`,
      name: `Person ${n}`,
      ...data,
    },
  });
}

/** Signs somebody in the way the sign-in flow would, and returns their cookie header. */
export async function signedIn(
  user: { id: string },
  data: Partial<Prisma.SessionUncheckedCreateInput> = {},
) {
  const token = randomBytes(16).toString('hex');
  await db.session.create({
    data: {
      sessionToken: hashToken(token),
      userId: user.id,
      expires: new Date(Date.now() + 86_400_000),
      ...data,
    },
  });
  return `${sessionCookie().name}=${token}`;
}

type Handler = (req: Request, ctx?: { params: Promise<unknown> }) => Promise<Response>;

interface Asked {
  as?: string;
  method?: string;
  body?: unknown;
  form?: FormData;
  params?: Record<string, string>;
  path?: string;
  headers?: Record<string, string>;
}

/** Calls a route handler like our own pages do. */
export async function call(handler: Handler, asked: Asked = {}) {
  const { as, body, form, params, path = '/api/x', headers } = asked;
  const method = asked.method ?? (body !== undefined || form ? 'POST' : 'GET');
  const res = await handler(
    new Request(`http://localhost:3000${path}`, {
      method,
      headers: {
        'sec-fetch-site': 'same-origin',
        'x-forwarded-for': '198.51.100.7',
        ...(as && { cookie: as }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...headers,
      },
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    }),
    { params: Promise.resolve(params ?? {}) },
  );
  const text = await res.text();
  const json = res.headers.get('content-type')?.startsWith('application/json');
  return { status: res.status, headers: res.headers, body: json ? JSON.parse(text) : text };
}
