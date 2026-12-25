import type { Detail, Palette, Placement, ShopRole, Style } from '@prisma/client';

export const styles: Record<Style, string> = {
  TRADITIONAL: 'Traditional',
  NEO_TRADITIONAL: 'Neo-traditional',
  JAPANESE: 'Japanese',
  BLACKWORK: 'Blackwork',
  FINE_LINE: 'Fine line',
  MINIMALIST: 'Minimalist',
  REALISM: 'Realism',
  TRIBAL: 'Tribal',
  BIOMECHANICAL: 'Biomechanical',
  ABSTRACT: 'Abstract',
  WATERCOLOR: 'Watercolour',
  GEOMETRIC: 'Geometric',
  DOTWORK: 'Dotwork',
  CHICANO: 'Chicano',
  OTHER: 'Something else',
};

export const placements: Record<Placement, string> = {
  FOREARM: 'Forearm',
  UPPER_ARM: 'Upper arm',
  WRIST: 'Wrist',
  HAND: 'Hand',
  FINGER: 'Finger',
  SHOULDER: 'Shoulder',
  CHEST: 'Chest',
  RIBS: 'Ribs',
  BACK: 'Back',
  HIP: 'Hip',
  THIGH: 'Thigh',
  CALF: 'Calf',
  ANKLE: 'Ankle',
  FOOT: 'Foot',
  NECK: 'Neck',
  BEHIND_EAR: 'Behind the ear',
  HALF_SLEEVE: 'Half sleeve',
  SLEEVE: 'Full sleeve',
  OTHER: 'Somewhere else',
};

export const palettes: Record<Palette, string> = {
  BLACK: 'Black',
  ACCENT: 'Black and one colour',
  COLOUR: 'Full colour',
};

export const details: Record<Detail, string> = {
  SIMPLE: 'Simple',
  MODERATE: 'Some detail',
  DETAILED: 'Detailed',
  INTRICATE: 'Intricate',
};

export const shopRoles: Record<ShopRole, string> = {
  RESIDENT: 'Resident',
  GUEST: 'Guest',
  APPRENTICE: 'Apprentice',
};

/** The same labels for the middle of a sentence. */
export const lower = <K extends string>(list: Record<K, string>) =>
  Object.fromEntries(
    Object.entries<string>(list).map(([key, label]) => [key, label.toLowerCase()]),
  ) as Record<K, string>;

/** The keys of one of the lists above, typed, for schemas and loops. */
export const keysOf = <K extends string>(list: Record<K, string>) =>
  Object.keys(list) as [K, ...K[]];
