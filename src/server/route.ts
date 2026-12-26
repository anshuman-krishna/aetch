import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { env } from './env';
import { clientAddress, take, type Rule } from './limits';
import { log } from './log';
import { sessionFrom, type Me } from './session';

/** An answer the caller is meant to read. Anything else that is thrown becomes a plain 500. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const notFound = (what = 'that') => new HttpError(404, `${what} does not exist`);

/**
 * Who may call a route.
 * - anyone: no session needed
 * - session: any live session, even one that still owes its two-factor code
 * - newcomer: code given, but no username picked yet
 * - member, artist, shop, admin: what they say
 * - cron: the scheduler, by bearer secret
 */
export type Who =
  'anyone' | 'session' | 'newcomer' | 'member' | 'artist' | 'shop' | 'admin' | 'cron';

type Caller<W extends Who> = W extends 'anyone'
  ? Me | null
  : W extends 'cron'
    ? null
    : W extends 'artist'
      ? Me & { artist: NonNullable<Me['artist']> }
      : W extends 'shop'
        ? Me & { shop: NonNullable<Me['shop']> }
        : Me;

type Schema = z.ZodType | undefined;
type Parsed<S extends Schema> = S extends z.ZodType ? z.output<S> : undefined;

interface Options<W extends Who, P extends Schema, Q extends Schema, B extends Schema> {
  who: W;
  /** defaults to `read` for GET and `write` for everything else */
  limit?: Rule | false;
  params?: P;
  query?: Q;
  /** json body */
  body?: B;
}

interface Call<W extends Who, P extends Schema, Q extends Schema, B extends Schema> {
  req: Request;
  me: Caller<W>;
  params: Parsed<P>;
  query: Parsed<Q>;
  body: Parsed<B>;
}

type Answer = Response | object | void;

const JSON_LIMIT = 64 * 1024;

/** Every handler under src/app is made here, so none can forget to say who may call it. */
export function route<
  W extends Who,
  P extends Schema = undefined,
  Q extends Schema = undefined,
  B extends Schema = undefined,
>(options: Options<W, P, Q, B>, handle: (call: Call<W, P, Q, B>) => Promise<Answer> | Answer) {
  const run = async (req: Request, ctx?: { params: Promise<unknown> }): Promise<Response> => {
    try {
      if (req.url.includes('%00')) throw new HttpError(400, 'that address cannot be right');
      const reading = req.method === 'GET' || req.method === 'HEAD';
      if (!reading) assertSameOrigin(req);

      const me = options.who === 'cron' ? null : await sessionFrom(req.headers.get('cookie'));
      assertAllowed(options.who, me, req);

      if (options.limit !== false) {
        const rule = options.limit ?? (reading ? 'read' : 'write');
        await assertWithin(rule, me?.id ?? clientAddress(req.headers));
      }

      const params = options.params?.safeParse(await ctx?.params);
      if (params?.error) throw notFound();

      const answer = await handle({
        req,
        me: me as Caller<W>,
        params: params?.data as Parsed<P>,
        query: (options.query &&
          check(options.query, Object.fromEntries(new URL(req.url).searchParams))) as Parsed<Q>,
        body: (options.body && check(options.body, await readJson(req))) as Parsed<B>,
      });
      return respond(answer);
    } catch (err) {
      return fail(err, req);
    }
  };
  return Object.assign(run, { who: options.who });
}

function check(schema: z.ZodType, input: unknown): unknown {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  const where = issue.path.length ? `${issue.path.join('.')}: ` : '';
  throw new HttpError(400, where + issue.message);
}

/**
 * Browsers say where a request came from; a write must come from our own pages. This is on top of
 * the SameSite cookie, not instead of it.
 */
function assertSameOrigin(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  const ok = site
    ? site === 'same-origin'
    : req.headers.get('origin') === new URL(env().APP_URL).origin;
  if (!ok) throw new HttpError(403, 'that request came from another site');
}

function assertAllowed(who: Who, me: Me | null, req: Request) {
  if (who === 'anyone') return;
  if (who === 'cron') return assertCron(req);
  if (!me) throw new HttpError(401, 'sign in first');
  if (who === 'session') return;
  if (me.twoFactor === 'needed') throw new HttpError(401, 'enter your two-factor code first');
  if (who === 'newcomer') return;
  if (!me.username) throw new HttpError(403, 'pick a username first');
  if (who === 'artist' && !me.artist) throw new HttpError(403, 'only artists can do that');
  if (who === 'shop' && !me.shop) throw new HttpError(403, 'only shop owners can do that');
  if (who === 'admin') {
    if (!me.isAdmin) throw notFound();
    if (me.twoFactor !== 'passed') throw new HttpError(403, 'admins need two-factor turned on');
  }
}

function assertCron(req: Request) {
  const secret = env().CRON_SECRET;
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  const wanted = Buffer.from(`Bearer ${secret}`);
  // no secret set means closed, not open
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted))
    throw notFound();
}

export async function assertWithin(rule: Rule, who: string, times?: number) {
  const { ok, retryAfter } = await take(rule, who, times);
  if (!ok)
    throw new HttpError(429, 'that is a lot at once, give it a minute', {
      'retry-after': String(retryAfter),
    });
}

async function readCapped(req: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const most = limit < 1e6 ? `${limit >> 10} kB` : `${limit >> 20} MB`;
  const tooBig = new HttpError(413, `that is over the ${most} limit`);
  if (Number(req.headers.get('content-length')) > limit) throw tooBig;

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  // the declared length can lie, so count what really arrives
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > limit) throw tooBig;
    chunks.push(part.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}

/** Postgres has no place for a zero character in a text, and nobody types one. */
function parseJson(text: string): unknown {
  if (/(?<!\\)(\\\\)*\\u0000/.test(text)) throw new SyntaxError('a zero character');
  return JSON.parse(text);
}

async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    throw new HttpError(415, 'send json');
  const bytes = await readCapped(req, JSON_LIMIT);
  try {
    return parseJson(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'that is not valid json');
  }
}

/**
 * A form with a `file` and, as json, its `fields`. Refused before it is held in memory when it is
 * too big, and the fields go through a schema like any other body.
 */
export async function readUpload<S extends z.ZodType>(req: Request, limit: number, schema: S) {
  const type = req.headers.get('content-type') ?? '';
  if (!type.startsWith('multipart/form-data')) throw new HttpError(415, 'send a form');
  const bytes = await readCapped(req, limit);
  let file: FormDataEntryValue | null;
  let fields: unknown;
  try {
    const form = await new Response(bytes, { headers: { 'content-type': type } }).formData();
    file = form.get('file');
    fields = parseJson(String(form.get('fields') ?? '{}'));
  } catch {
    throw new HttpError(400, 'that form could not be read');
  }
  return {
    fields: check(schema, fields) as z.output<S>,
    file: file instanceof Blob && file.size ? new Uint8Array(await file.arrayBuffer()) : null,
  };
}

function respond(answer: Answer): Response {
  if (!answer) return respond(new Response(null, { status: 204 }));
  if (!(answer instanceof Response)) return respond(Response.json(answer));
  if (answer.headers.has('cache-control')) return answer;
  // a redirect's own headers are read-only, so they go on a copy
  const res = new Response(answer.body, answer);
  res.headers.set('cache-control', 'private, no-store');
  return res;
}

function fail(err: unknown, req: Request): Response {
  if (err instanceof HttpError)
    return respond(
      Response.json({ error: err.message }, { status: err.status, headers: err.headers }),
    );

  const id = crypto.randomUUID();
  log.error({ err, id, method: req.method, path: new URL(req.url).pathname }, 'unexpected error');
  return respond(
    Response.json({ error: `something broke on our side (${id.slice(0, 8)})` }, { status: 500 }),
  );
}
