import type { Detail, Palette, Placement, Style } from '@prisma/client';
import { readPicture } from '@/lib/pixels';

/** What the try-on knows about a drawing. Somebody's own has nothing but a name. */
export interface Drawing {
  title: string;
  /** where the picture is on our side, or any name for one that was picked here */
  src: string;
  file?: Blob;
  designId?: string;
  slug?: string;
  artist?: { name: string; slug: string };
  styles?: Style[];
  placement?: Placement | null;
  palette?: Palette;
  detail?: Detail;
  minWidthCm?: number | null;
  taken?: boolean;
}

export interface Thumb {
  slug: string;
  title: string;
  src: string;
}

export async function readDrawing({ src, file }: Drawing, longest: number) {
  if (file) return readPicture(file, longest);
  const res = await fetch(src);
  if (!res.ok) throw new Error('the drawing did not arrive');
  return readPicture(await res.blob(), longest);
}

export const cm = (mm: number) => (mm / 10).toFixed(1);
