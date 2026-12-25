import { z } from 'zod';

const MOST = 10;
const LONGEST = 40;

const tidy = (word: string) =>
  word
    .normalize('NFKC')
    .toLowerCase()
    // marks too: without them devanagari and thai words fall apart
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .slice(0, LONGEST)
    .replace(/^-+|-+$/g, '');

/** "#Healed, fine-line" is healed and fine-line. */
export const readTags = (text: string) =>
  [...new Set(text.split(/[\s,#]+/).flatMap((word) => tidy(word) || []))].slice(0, MOST);

/** A tag as it stands in an address, or nothing when it cannot be one. */
export const tagFrom = z
  .string()
  .transform((raw, ctx) => {
    try {
      return decodeURIComponent(raw);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'not an address' });
      return z.NEVER;
    }
  })
  .refine((tag) => tag && tag === tidy(tag));
