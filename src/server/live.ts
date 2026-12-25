import { Client } from 'pg';
import { db, type Tx } from './db';
import { env } from './env';
import { log } from './log';

const CHANNEL = 'aetch_news';
/** Then the browser connects again, and the session is looked at again with it. */
const LASTS = 4 * 60_000;
const HEARTBEAT = 25_000;
/** Open pages one person can have listening. With one more, the oldest is let go. */
const MOST_PAGES = 12;

/**
 * What somebody has not seen yet, and a mark that is another one whenever there is something new
 * for them. A page carries the mark it was made with, so it can tell that it is out of date.
 */
export async function newsFor(userId: string) {
  const [{ messages, notices, latest }] = await db.$queryRaw<
    { messages: number; notices: number; latest: Date | null }[]
  >`
    SELECT
      (SELECT count(*)::int FROM "Message" m
        JOIN "ConversationMember" c ON c."conversationId" = m."conversationId"
        WHERE c."userId" = ${userId} AND m."senderId" <> ${userId}
          AND m."createdAt" > coalesce(c."lastReadAt", '-infinity')) AS messages,
      (SELECT count(*)::int FROM "Notification"
        WHERE "userId" = ${userId} AND "readAt" IS NULL) AS notices,
      (SELECT max(t."lastMessageAt") FROM "Conversation" t
        JOIN "ConversationMember" c ON c."conversationId" = t."id"
        WHERE c."userId" = ${userId}) AS latest`;
  return { messages, notices, mark: `${messages}.${notices}.${latest?.getTime() ?? 0}` };
}

/** Tells the open pages of these people to look again, once the transaction it is part of is through. */
export async function nudge(people: string[], tx: Pick<Tx, '$executeRaw'> = db) {
  await tx.$executeRaw`SELECT pg_notify(${CHANNEL}, ${people.join(' ')})`;
}

interface Stream {
  ring: () => void;
  end: () => void;
}

const streams = new Map<string, Set<Stream>>();
let line: Promise<Client> | undefined;

const endAll = () => {
  for (const { end } of [...streams.values()].flatMap((own) => [...own])) end();
};

/** One connection per process that hears every nudge, open for as long as somebody is listening. */
async function listen(): Promise<Client> {
  const { DATABASE_URL, DATABASE_URL_DIRECT } = env();
  // a pooler passes connections around, and what we listen for would reach somebody else
  const client = new Client(DATABASE_URL_DIRECT ?? DATABASE_URL);
  client.on('notification', ({ payload = '' }) => {
    for (const id of payload.split(' ')) streams.get(id)?.forEach(({ ring }) => ring());
  });
  client.on('error', (err) => {
    log.warn({ err }, 'lost the line that hears about news');
    // the browsers connect again by themselves, and catch up when they do
    endAll();
  });
  await client.connect();
  await client.query(`LISTEN ${CHANNEL}`);
  // a server that is told to stop waits for open answers, and these would keep it for minutes
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, endAll);
  return client;
}

function hangUp() {
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.off(signal, endAll);
  line
    ?.then((client) => client.end())
    .catch((err) => log.warn({ err }, 'could not close the line that hears about news'));
  line = undefined;
}

/**
 * The stream one open page holds. All that ever comes down it is the mark: what is new the page
 * asks for itself, the usual way, so nothing here has to know who may read what.
 */
export async function openStream(userId: string, signal: AbortSignal): Promise<Response> {
  const encoder = new TextEncoder();
  let pipe!: ReadableStreamDefaultController<Uint8Array>;
  let open = true;
  const say = (text: string) => {
    if (open) pipe.enqueue(encoder.encode(text));
  };

  function stop() {
    if (!open) return false;
    open = false;
    clearInterval(beat);
    clearTimeout(enough);
    const own = streams.get(userId);
    own?.delete(stream);
    if (!own?.size) streams.delete(userId);
    if (!streams.size) hangUp();
    return true;
  }

  const stream: Stream = {
    ring: () =>
      void newsFor(userId).then(
        ({ mark }) => say(`data: ${mark}\n\n`),
        (err) => {
          log.warn({ err }, 'could not look up what is new');
          stream.end();
        },
      ),
    end: () => {
      if (stop()) pipe.close();
    },
  };
  const beat = setInterval(() => say(':\n\n'), HEARTBEAT);
  const enough = setTimeout(stream.end, LASTS);
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => void (pipe = controller),
    cancel: () => void stop(),
  });
  signal.addEventListener('abort', stream.end, { once: true });

  // on the list before the line is up, or the last stream to leave could hang up on this one
  const own = streams.get(userId) ?? new Set();
  if (own.size >= MOST_PAGES) [...own][0].end();
  streams.set(userId, own.add(stream));
  const mine = (line ??= listen());
  try {
    await mine;
  } catch (err) {
    if (line === mine) line = undefined;
    stream.end();
    throw err;
  }
  // whoever left before we were listening for that is not told again
  if (signal.aborted) stream.end();
  // something may have come between the page being made and this
  else stream.ring();
  return new Response(body, {
    headers: {
      'content-type': 'text/event-stream',
      // compressed or buffered, it would arrive when it is over
      'cache-control': 'private, no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  });
}
