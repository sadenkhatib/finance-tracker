import { CSSProperties, ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { C, FONT, RADIUS, SHADOW, ink } from '../tokens';
import { LogoMark } from './Logo';
import { useAuth } from '../context/AuthContext';

// ── Card ──────────────────────────────────────────────────────────

interface CardProps {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
}

export function Card({ children, style, className }: CardProps) {
  return (
    <div
      className={className}
      style={{
        background: C.card,
        borderRadius: RADIUS.card,
        border: `1px solid ${C.border}`,
        boxShadow: SHADOW.card,
        padding: 24,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ── Badge ─────────────────────────────────────────────────────────

interface BadgeProps {
  color: string;
  bg: string;
  children: ReactNode;
}

export function Badge({ color, bg, children }: BadgeProps) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px 10px',
        borderRadius: RADIUS.pill,
        fontSize: 12,
        fontWeight: 600,
        color: ink(color),
        background: bg,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

// ── StatCard ──────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  accent: string;
  icon: IconName;
  trend?: number;
}

export function StatCard({ label, value, sub, accent, icon, trend }: StatCardProps) {
  return (
    <Card className="stat-card" style={{ padding: '20px 22px 22px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 18,
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            background: accent + '1f',
            boxShadow: `inset 0 0 0 1px ${accent}26`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon name={icon} size={16} color={ink(accent)} />
        </div>
        <div style={{ fontSize: 13, fontWeight: 500, color: C.textMid }}>{label}</div>
      </div>
      <div
        className="stat-value"
        style={{
          fontFamily: FONT.display,
          fontSize: 28,
          fontWeight: 600,
          color: C.text,
          letterSpacing: '-0.03em',
          lineHeight: 1.1,
        }}
      >
        {value}
      </div>
      {sub && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.textLight, marginTop: 8 }}>
          <span style={{ width: 6, height: 6, borderRadius: 2, background: accent, flexShrink: 0 }} />
          {sub}
        </div>
      )}
      {trend !== undefined && (
        <div
          style={{
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            color: ink(trend >= 0 ? C.green : C.red),
          }}
        >
          {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% vs last month
        </div>
      )}
    </Card>
  );
}

// ── UploadButton ──────────────────────────────────────────────────

interface UploadButtonProps {
  onUpload: (file: File) => Promise<void>;
  label?: string;
  uploading?: boolean;
}

const UploadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V4M6 10l6-6 6 6" />
    <path d="M4 20h16" />
  </svg>
);

export function UploadButton({ onUpload, label = 'Upload CSV', uploading = false }: UploadButtonProps) {
  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await onUpload(file);
    e.target.value = '';
  };

  return (
    <label
      className="btn btn-primary"
      aria-disabled={uploading}
      style={{ cursor: uploading ? 'wait' : 'pointer' }}
    >
      <UploadIcon />
      {uploading ? 'Processing…' : label}
      <input
        type="file"
        accept=".csv"
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
        onChange={handleChange}
        disabled={uploading}
      />
    </label>
  );
}

// ── EmptyState ────────────────────────────────────────────────────

interface EmptyStateProps {
  onUpload: (file: File) => Promise<void>;
  uploading?: boolean;
  /** Opens Settings, where the Gemini switch lives. */
  onOpenSettings: () => void;
}

export function EmptyState({ onUpload, uploading, onOpenSettings }: EmptyStateProps) {
  const { user } = useAuth();
  const aiEnabled = user?.user_metadata?.ai_categorisation !== false;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 32px',
        gap: 16,
        textAlign: 'center',
      }}
    >
      <div style={{ color: C.textLight }}>
        <LogoMark size={52} />
      </div>
      <div style={{ fontFamily: FONT.display, fontSize: 20, fontWeight: 600, color: C.text, letterSpacing: '-0.02em' }}>
        No transactions yet
      </div>
      <div style={{ fontSize: 14, color: C.textMid, maxWidth: 340, lineHeight: 1.7 }}>
        Upload a CSV export from your bank to get started. Clarity works out the columns, dates and
        currency on its own, so there's nothing to set up.
      </div>
      <UploadButton onUpload={onUpload} label="Upload your first CSV" uploading={uploading} />
      {/* Said here, before the first upload, so nobody finds out about Gemini only in Settings. */}
      <div style={{ fontSize: 12.5, color: C.textLight, maxWidth: 380, lineHeight: 1.6, marginTop: 4 }}>
        {aiEnabled
          ? "Merchant names Clarity can't categorise on its own are sent to Google's Gemini. Amounts and dates never are."
          : "Gemini is off, so merchants Clarity can't categorise on its own are filed under Other."}{' '}
        <button type="button" className="text-link" onClick={onOpenSettings}>
          {aiEnabled ? 'Turn this off' : 'Change this'}
        </button>
      </div>
    </div>
  );
}
