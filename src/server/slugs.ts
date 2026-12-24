import { randomBytes } from 'node:crypto';
import { slugify } from '@/lib/slug';
import { isUniqueClash } from './db';

/** Runs `create` with a tidy slug, and once more with a tail if somebody already has that one. */
export async function withSlug<T>(
  name: string,
  fallback: string,
  create: (slug: string) => Promise<T>,
): Promise<T> {
  const tidy = slugify(name) || fallback;
  try {
    return await create(tidy);
  } catch (err) {
    if (!isUniqueClash(err)) throw err;
  }
  return create(`${tidy}-${randomBytes(3).toString('hex')}`);
}
