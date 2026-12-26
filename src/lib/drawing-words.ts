import type { Detail, Palette, Placement, Style } from '@prisma/client';
import { lower, placements, styles } from './labels';

export interface Ask {
  idea?: string | null;
  /** the tattoo it has to hide */
  covers?: string | null;
  style?: Style | null;
  placement?: Placement | null;
  palette: Palette;
  detail: Detail;
}

const inks: Record<Palette, string> = {
  BLACK: 'Black ink only, shaded with lines and dots and not with grey wash.',
  ACCENT: 'Black ink and one single accent colour.',
  COLOUR: 'Full colour, with a black outline round every shape.',
};

const amounts: Record<Detail, string> = {
  SIMPLE: 'A handful of bold shapes and no small detail.',
  MODERATE: 'Some detail, and still readable from across a room.',
  DETAILED: 'Rich in detail, with clear gaps between the lines so that it ages well.',
  INTRICATE: 'Very intricate, with fine lines that do not run into each other.',
};

const tall: Placement[] = [
  'FOREARM',
  'UPPER_ARM',
  'RIBS',
  'THIGH',
  'CALF',
  'NECK',
  'FINGER',
  'HALF_SLEEVE',
  'SLEEVE',
];

/** Long limbs want tall drawings, a chest wants a wide one. */
export function sizeFor(placement?: Placement | null) {
  if (placement === 'CHEST') return '1536x1024';
  return placement && tall.includes(placement) ? '1024x1536' : '1024x1024';
}

/** What the image service is told. The try-on and the stencil want one drawing on white paper. */
export function promptFor({ idea, covers, style, placement, palette, detail }: Ask): string {
  return [
    `A tattoo design${idea ? `: ${idea.replace(/[.\s]+$/, '')}` : ''}.`,
    covers &&
      `It covers up an older tattoo and has to hide it completely. The old one: ${covers.replace(/[.\s]+$/, '')}. Put solid black and the densest parts where the old lines would show through.`,
    style && style !== 'OTHER' && `Style: ${lower(styles)[style]}.`,
    placement &&
      placement !== 'OTHER' &&
      `It goes on the ${lower(placements)[placement].replace(/^behind the /, 'skin behind the ')} and follows that shape.`,
    inks[palette],
    amounts[detail],
    'One design, whole and centred, flat on plain white paper. No skin, no body, no frame, no shadow, no signature, and no words that are not asked for above.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** What it is called on a page. */
export const nameOfDrawing = ({ idea, covers }: Pick<Ask, 'idea' | 'covers'>) =>
  idea || (covers ? `Something over: ${covers}` : 'A drawing');
