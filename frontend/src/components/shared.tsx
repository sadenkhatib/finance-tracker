import { CSSProperties, ReactNode, useId, useState } from 'react';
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
      <FileHelp />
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

// ── FileHelp ──────────────────────────────────────────────────────

/** "Which file should I upload?" — explains card vs checking exports. */
export function FileHelp({ align = 'center' }: { align?: 'center' | 'left' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div style={{ fontSize: 13, color: C.textMid, lineHeight: 1.7, textAlign: 'left', maxWidth: 420, alignSelf: align === 'center' ? 'center' : 'flex-start' }}>
      <div style={{ textAlign: align }}>
        <button type="button" className="text-link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          Which file should I upload?
        </button>
      </div>
      {open && (
        <div id={id} className="file-help">
          <p><strong>Checking account.</strong> Paychecks, bills, transfers and debit card purchases. This is the one that shows your income and savings.</p>
          <p><strong>Credit card.</strong> Each card purchase, usually with your bank's own category. Upload it alongside checking. Card payments aren't counted as spending, so nothing is counted twice.</p>
          <p><strong>Getting the file.</strong> On your bank's website, open the account, find Download or Export above the transactions, and choose CSV. Pick the longest date range it offers.</p>
        </div>
      )}
    </div>
  );
}

// ── AddAccountCard ────────────────────────────────────────────────

/** Stands in for income and savings when the data has no income, e.g. a
 *  credit card export on its own, instead of showing a misleading $0. */
export function AddAccountCard({ onUpload, uploading }: { onUpload: (file: File) => Promise<void>; uploading?: boolean }) {
  return (
    <Card style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 32, height: 32, borderRadius: 10, background: C.green + '1f',
            boxShadow: `inset 0 0 0 1px ${C.green}26`, display: 'flex', alignItems: 'center',
            justifyContent: 'center', flexShrink: 0,
          }}
        >
          <Icon name="trendUp" size={16} color={ink(C.green)} />
        </div>
        <div style={{ fontSize: 13, fontWeight: 500, color: C.textMid }}>Income and savings</div>
      </div>
      <div style={{ fontSize: 14, color: C.text, lineHeight: 1.6, maxWidth: 520 }}>
        No paychecks in your uploads yet. Add your checking account's CSV to see what comes in and what you keep.
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <UploadButton onUpload={onUpload} label="Upload checking CSV" uploading={uploading} />
      </div>
      <FileHelp align="left" />
    </Card>
  );
}
