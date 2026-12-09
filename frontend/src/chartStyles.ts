import { C, SHADOW } from './tokens';

/** Tooltip box shared by every Recharts chart. */
export const tooltipStyle = {
  background: C.surface2,
  border: 'none',
  borderRadius: 10,
  boxShadow: SHADOW.float,
  color: C.text,
  fontSize: 13,
  padding: '8px 12px',
} as const;
