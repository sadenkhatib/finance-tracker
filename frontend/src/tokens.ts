import type { Category } from './types';
import type { IconName } from './components/Icon';

/*
 * Theme tokens. Surfaces and text are CSS variables (see index.css) so the
 * light/dark switch needs no re-render: bg (page) → sidebar → card → surface2.
 * Accent colours stay 6-digit hex because components append alpha suffixes
 * (e.g. `${C.brand}22`); they are chosen to read on both themes.
 * The *Light keys are translucent tints that work on either background.
 */
export const C = {
  // Brand accents: teal-green primary, gold highlight
  brand:       '#14b48c',
  brandMid:    '#0f9474',
  brandLight:  'rgba(20,180,140,0.14)',
  gold:        '#d4b25a',
  goldLight:   'rgba(212,178,90,0.14)',

  // Semantic
  blue:        '#5c9df5',
  blueLight:   'rgba(92,157,245,0.14)',
  green:       '#3ecf8e',
  greenLight:  'rgba(62,207,142,0.13)',
  red:         '#f0646c',
  redLight:    'rgba(240,100,108,0.13)',
  amber:       '#efa53e',
  amberLight:  'rgba(239,165,62,0.14)',
  purple:      '#a68cf7',
  purpleLight: 'rgba(166,140,247,0.14)',
  teal:        '#3ec3d6',
  tealLight:   'rgba(62,195,214,0.14)',

  // Text
  text:        'var(--text)',
  textMid:     'var(--text-mid)',
  textLight:   'var(--text-light)',

  // Surface
  bg:          'var(--bg)',
  card:        'var(--card)',
  surface2:    'var(--surface2)',
  hover:       'var(--overlay)',
  border:      'var(--border)',
  sidebar:     'var(--sidebar)',
  sidebarMid:  'var(--surface2)',

  // Legacy aliases kept for compat (used as button backgrounds)
  navy:        'var(--surface2)',
  navyMid:     'var(--surface2)',
} as const;

/** Layered shadows: base surfaces sit low, raised elements lift, menus float. */
export const SHADOW = {
  card:   'var(--shadow-card)',
  raised: 'var(--shadow-raised)',
  float:  'var(--shadow-float)',
} as const;

export const RADIUS = { card: 18, control: 12, pill: 99 } as const;

export const FONT = {
  display: "'Sora', 'DM Sans', sans-serif",
  body:    "'DM Sans', sans-serif",
} as const;

/** Spacing scale used for layout gaps and padding. */
export const SPACE = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32 } as const;

export const CAT_META: Record<Category, { icon: IconName; color: string }> = {
  Groceries:     { icon: 'cart', color: C.green  },
  Dining:        { icon: 'utensils', color: C.amber  },
  Transport:     { icon: 'car', color: C.blue   },
  Entertainment: { icon: 'film', color: C.purple },
  Subscriptions: { icon: 'repeat', color: C.teal   },
  Shopping:      { icon: 'bag', color: C.red   },
  Health:        { icon: 'pulse', color: '#e27aa5' },
  Travel:        { icon: 'plane', color: '#e0905f' },
  Utilities:     { icon: 'bolt', color: '#8fa3b8' },
  Giving:        { icon: 'heart', color: C.gold },
  Income:        { icon: 'briefcase', color: C.blue   },
  Other:         { icon: 'tag', color: C.textLight },
};

export const CATEGORIES: Category[] = [
  'Groceries', 'Dining', 'Transport', 'Entertainment',
  'Subscriptions', 'Shopping', 'Health', 'Travel',
  'Utilities', 'Giving', 'Income', 'Other',
];

/**
 * Accent colour for text. Identical in dark mode; in light mode it mixes the
 * accent toward the text colour (--ink in index.css) so it stays readable on white.
 */
export const ink = (color: string): string => `color-mix(in srgb, ${color} var(--ink), var(--text))`;
