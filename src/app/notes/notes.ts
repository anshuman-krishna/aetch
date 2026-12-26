import type { ComponentType } from 'react';
import { aftercare } from './aftercare';
import { before } from './before';
import { kept } from './kept';
import { lasting } from './lasting';

export interface Note {
  slug: string;
  title: string;
  /** one line for the list and for search engines */
  about: string;
  body: ComponentType;
  /** where it comes from, name and address */
  sources?: [string, string][];
}

export const notes: Note[] = [before, aftercare, lasting, kept];
