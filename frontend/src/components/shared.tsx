import { CSSProperties, ReactNode } from 'react';
import { C } from '../tokens';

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
        borderRadius: 16,
        border: `1px solid ${C.border}`,
        boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(14,43,39,0.06)',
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
        padding: '3px 10px',
        borderRadius: 99,
        fontSize: 12,
        fontWeight: 600,
        color,
        background: bg,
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
  icon: string;
  trend?: number;
}

export function StatCard({ label, value, sub, accent, icon, trend }: StatCardProps) {
  return (
    <Card style={{ padding: '20px 24px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: 16,
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: C.textMid,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
          }}
        >
          {label}
        </div>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 11,
            background: accent + '18',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 18,
          }}
        >
          {icon}
        </div>
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: C.text, letterSpacing: -0.5 }}>
        {value}
      </div>
      {sub && (
        <div style={{ fontSize: 12, color: C.textLight, marginTop: 6 }}>{sub}</div>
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
            color: trend >= 0 ? C.green : C.red,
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

export function UploadButton({ onUpload, label = 'Upload CSV', uploading = false }: UploadButtonProps) {
  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await onUpload(file);
    e.target.value = '';
  };

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '11px 20px',
        borderRadius: 12,
        background: uploading ? C.brandMid : C.brand,
        color: '#fff',
        fontSize: 14,
        fontWeight: 600,
        cursor: uploading ? 'wait' : 'pointer',
        transition: 'background 0.2s',
        pointerEvents: uploading ? 'none' : 'auto',
      }}
    >
      <span style={{ fontSize: 16 }}>{uploading ? '⏳' : '⬆'}</span>
      {uploading ? 'Processing…' : label}
      <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleChange} disabled={uploading} />
    </label>
  );
}

// ── EmptyState ────────────────────────────────────────────────────

interface EmptyStateProps {
  onUpload: (file: File) => Promise<void>;
  uploading?: boolean;
}

export function EmptyState({ onUpload, uploading }: EmptyStateProps) {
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
      <div style={{ fontSize: 48 }}>📂</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>No transactions yet</div>
      <div style={{ fontSize: 14, color: C.textLight, maxWidth: 320 }}>
        Upload a CSV export from any bank to get started. Clarity supports Barclays, Chase, Revolut,
        Bank of America, and more.
      </div>
      <UploadButton onUpload={onUpload} label="Upload your first CSV" uploading={uploading} />
    </div>
  );
}
