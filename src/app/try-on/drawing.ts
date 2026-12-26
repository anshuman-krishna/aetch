import type { Drawing as Row, Prisma } from '@prisma/client';
import { nameOfDrawing } from '@/lib/drawing-words';
import { isTaken, plateFields } from '@/server/flash';
import type { Drawing } from './shared';

/** What has to be read about a design before somebody can put it on. */
export const wanted = {
  ...plateFields,
  styles: true,
  placement: true,
  palette: true,
  detail: true,
  minWidthCm: true,
  artist: { select: { name: true, slug: true, userId: true } },
} as const satisfies Prisma.DesignSelect;

export const fromWall = (design: Prisma.DesignGetPayload<{ select: typeof wanted }>): Drawing => ({
  title: design.title,
  src: `/files/${design.imageKey}/full`,
  designId: design.id,
  slug: design.slug,
  artist: { name: design.artist.name, slug: design.artist.slug },
  styles: design.styles,
  placement: design.placement,
  palette: design.palette,
  detail: design.detail,
  minWidthCm: design.minWidthCm,
  taken: isTaken(design),
});

/** One that was drawn for them from a description. */
export const described = (drawing: Row): Drawing => ({
  title: nameOfDrawing(drawing),
  src: `/files/${drawing.imageKey}/full`,
  styles: drawing.style ? [drawing.style] : [],
  placement: drawing.placement,
  palette: drawing.palette,
  detail: drawing.detail,
});

/** Ours, for a wall nobody has hung anything on yet. */
export const houseDrawing: Drawing = { title: 'Swallow', src: '/art/swallow' };
