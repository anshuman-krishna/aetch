import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { promptFor, sizeFor } from '@/lib/drawing-words';
import type { drawingFields } from '@/lib/schemas';
import { db } from './db';
import { env } from './env';
import { later } from './later';
import { take } from './limits';
import { log } from './log';
import { notify } from './notices';
import { dropPicture, keepPicture } from './pictures';
import { HttpError, notFound } from './route';
import type { Me } from './session';

type Ask = z.output<typeof drawingFields>;

const PATIENCE = 150_000;
/** One that still waits after this was forgotten, by a server that stopped in between. */
const FORGOTTEN = 2 * PATIENCE;
export const PER_PAGE = 24;

export const canDraw = () => !!env().OPENAI_API_KEY;

class Refused extends Error {}

const good = z.object({ data: z.array(z.object({ b64_json: z.string() })).min(1) });
const bad = z.object({
  error: z.object({ code: z.string().nullish(), type: z.string().nullish() }),
});

/** One picture from the image service. It is told what to draw, and never for whom. */
async function askService(ask: Ask, userId: string): Promise<Uint8Array> {
  const { OPENAI_API_KEY, OPENAI_BASE_URL, DRAWING_MODEL, AUTH_SECRET } = env();
  const res = await fetch(`${OPENAI_BASE_URL.replace(/\/+$/, '')}/images/generations`, {
    method: 'POST',
    headers: { authorization: `Bearer ${OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: DRAWING_MODEL,
      prompt: promptFor(ask),
      size: sizeFor(ask.placement),
      quality: 'medium',
      background: 'opaque',
      output_format: 'png',
      // lets the service tell people apart without knowing who they are
      safety_identifier: createHmac('sha256', AUTH_SECRET).update(`draws ${userId}`).digest('hex'),
    }),
    signal: AbortSignal.timeout(PATIENCE),
  });
  const answer: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const { code, type } = bad.safeParse(answer).data?.error ?? {};
    if (code === 'moderation_blocked') throw new Refused();
    throw new Error(`the image service answered ${res.status} ${code ?? type ?? ''}`.trim());
  }
  return Buffer.from(good.parse(answer).data[0].b64_json, 'base64');
}

const outcomes = {
  READY: 'Your drawing is there',
  FAILED: 'Your drawing did not work out',
  REFUSED: 'Your drawing was turned down',
} as const;

async function finish(id: string, userId: string, ask: Ask) {
  let status: keyof typeof outcomes = 'READY';
  let imageKey: string | undefined;
  try {
    imageKey = (await keepPicture('drawings', await askService(ask, userId))).key;
  } catch (err) {
    status = err instanceof Refused ? 'REFUSED' : 'FAILED';
    if (status === 'FAILED') log.error({ err }, 'a drawing did not work out');
  }
  const { count } = await db.drawing.updateMany({ where: { id }, data: { status, imageKey } });
  // it can be thrown away while it is still being drawn
  if (!count) return dropPicture(imageKey);
  await notify(userId, { kind: 'DRAWING', text: outcomes[status], href: '/draw', from: null });
}

/** Takes the order and answers at once. The drawing itself takes a minute or two. */
export async function draw(me: Me, ask: Ask) {
  if (!canDraw()) throw notFound('an image service');
  const { ok } = await take('drawingsToday', 'everybody', env().DRAWINGS_PER_DAY);
  if (!ok) throw new HttpError(429, 'that is all the drawings for today, come back tomorrow');
  const { id } = await db.drawing.create({
    data: { ...ask, idea: ask.idea ?? '', userId: me.id },
    select: { id: true },
  });
  later('a drawing', () => finish(id, me.id, ask));
}

/** Theirs, the newest first. */
export async function drawingsOf(userId: string, page: number) {
  const [drawings, total] = await Promise.all([
    db.drawing.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.drawing.count({ where: { userId } }),
  ]);
  const forgotten = new Date(Date.now() - FORGOTTEN);
  return {
    pages: Math.max(1, Math.ceil(total / PER_PAGE)),
    drawings: drawings.map((one) =>
      one.status === 'PENDING' && one.createdAt < forgotten
        ? { ...one, status: 'FAILED' as const }
        : one,
    ),
  };
}
