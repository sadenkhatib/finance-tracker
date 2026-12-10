import { C, FONT } from '../tokens';

/**
 * Clarity mark: three category bars, long, short, long, that together read as
 * a "C", for spending sorted into categories. A dark tile with a faint ring so
 * it holds its edge on the dark theme too. Same drawing as public/favicon.svg.
 */
export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect width="32" height="32" rx="8" fill="#121313" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke="rgba(255,255,255,0.1)" />
      <g strokeWidth={3.6} strokeLinecap="round">
        <path d="M9.5 9.5h13" stroke={MARK.bar} />
        <path d="M9.5 16h6.5" stroke={MARK.accent} />
        <path d="M9.5 22.5h13" stroke={MARK.bar} />
      </g>
    </svg>
  );
}

/** The mark's own colours: a lighter cut of the brand teal, and the brand gold. */
const MARK = { bar: '#5fd3b0', accent: C.gold } as const;

/** Mark plus wordmark, used in the sidebar and on the sign-in page. */
export function Logo({ size = 30, fontSize = 20 }: { size?: number; fontSize?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text }}>
      <LogoMark size={size} />
      <span
        style={{
          fontFamily: FONT.display,
          fontSize,
          fontWeight: 700,
          letterSpacing: '-0.035em',
          lineHeight: 1,
        }}
      >
        Clarity
      </span>
    </div>
  );
}
