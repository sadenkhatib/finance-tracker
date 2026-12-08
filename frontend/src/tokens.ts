import type { Category } from './types';

export const C = {
  // Brand — derived from logo
  brand:       '#1e5f56',   // dark teal (C ring)
  brandMid:    '#165249',   // hover/pressed teal
  brandLight:  '#e8f5f3',   // tinted bg
  gold:        '#c9a84c',   // logo arrow accent
  goldLight:   '#fdf6e3',

  // Semantic
  blue:        '#2563eb',
  blueLight:   '#eff6ff',
  green:       '#16a34a',
  greenLight:  '#f0fdf4',
  red:         '#dc2626',
  redLight:    '#fef2f2',
  amber:       '#d97706',
  amberLight:  '#fffbeb',
  purple:      '#7c3aed',
  purpleLight: '#f5f3ff',
  teal:        '#0891b2',
  tealLight:   '#ecfeff',

  // Text
  text:        '#0d1a2d',
  textMid:     '#4a5568',
  textLight:   '#8897ab',

  // Surface
  bg:          '#f0f2f5',
  card:        '#ffffff',
  border:      '#e8edf3',
  sidebar:     '#0e2b27',   // deep teal sidebar
  sidebarMid:  '#1a4d45',

  // Legacy aliases kept for compat
  navy:        '#0e2b27',
  navyMid:     '#1a4d45',
} as const;

export const CAT_META: Record<Category, { icon: string; color: string }> = {
  Groceries:     { icon: '🛒', color: C.green  },
  Dining:        { icon: '🍔', color: C.amber  },
  Transport:     { icon: '🚗', color: C.blue   },
  Entertainment: { icon: '🎬', color: C.purple },
  Subscriptions: { icon: '📱', color: C.teal   },
  Shopping:      { icon: '🛍️', color: C.red   },
  Health:        { icon: '💊', color: C.teal   },
  Travel:        { icon: '✈️', color: C.purple },
  Utilities:     { icon: '⚡', color: C.amber  },
  Income:        { icon: '💼', color: C.blue   },
  Other:         { icon: '📌', color: C.textLight },
};

export const CATEGORIES: Category[] = [
  'Groceries', 'Dining', 'Transport', 'Entertainment',
  'Subscriptions', 'Shopping', 'Health', 'Travel',
  'Utilities', 'Income', 'Other',
];
