import { C, FONT } from './tokens';

/** Shared heading styles so every page uses the same type scale. */
export const pageTitle = {
  fontFamily: FONT.display,
  fontSize: 28,
  fontWeight: 600,
  color: C.text,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
} as const;

export const pageSub = { fontSize: 14, color: C.textMid, marginTop: 6 } as const;

export const cardTitle = {
  fontFamily: FONT.display,
  fontSize: 16,
  fontWeight: 600,
  color: C.text,
  letterSpacing: '-0.02em',
} as const;
