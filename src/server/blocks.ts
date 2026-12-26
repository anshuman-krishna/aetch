import { nameOf } from '@/lib/people';
import { db, oneAtATime, type Tx } from './db';
import { HttpError } from './route';

/** Two people have one thread and one door between them, whoever came first. */
export const pairOf = (a: string, b: string) => [a, b].sort().join(' ');

/** Which of the two has had enough of the other. */
export async function blockBetween(me: string, them: string, tx: Pick<Tx, 'block'> = db) {
  const found = await tx.block.findMany({
    where: {
      OR: [
        { byId: me, onId: them },
        { byId: them, onId: me },
      ],
    },
    select: { byId: true },
  });
  return {
    mine: found.some(({ byId }) => byId === me),
    theirs: found.some(({ byId }) => byId === them),
  };
}

export const mineFirst = () =>
  new HttpError(409, 'you do not want to hear from them, let them in again first');

/**
 * For whatever one of them does to the other. It waits for a door that is closing at this moment,
 * so nothing slips in behind it, and whoever was shut out is told no more than that.
 */
export async function mustBeOpen(
  tx: Tx,
  me: string,
  them: { id: string; name: string | null; username: string | null },
  what: string,
) {
  await oneAtATime(tx, `pair:${pairOf(me, them.id)}`);
  const { mine, theirs } = await blockBetween(me, them.id, tx);
  if (theirs) throw new HttpError(403, `${nameOf(them)} is not taking ${what}`);
  if (mine) throw mineFirst();
}
