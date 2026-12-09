import { C, FONT } from '../tokens';

/**
 * Clarity mark: three concentric arcs opening to the upper right around a
 * focal point, a "C" that reads as a lens coming into focus.
 * Monochrome; it takes the current text colour.
 */
export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-2 -2 36 36"
      fill="none"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <g stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
        <path d="M20.79 2.84A14 14 0 1 0 29.79 13.57" />
        <path d="M17.39 6.10A10 10 0 1 0 25.99 16.35" />
        <path d="M14.96 10.09A6 6 0 1 0 21.64 18.05" />
      </g>
      <circle cx={16} cy={16} r={2.2} fill="currentColor" />
    </svg>
  );
}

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
