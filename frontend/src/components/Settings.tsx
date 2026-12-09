import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { C, FONT, ink } from '../tokens';
import { Card } from './shared';
import { pageTitle, pageSub, cardTitle } from '../textStyles';

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <div style={cardTitle}>{title}</div>
        {subtitle && <div style={{ fontSize: 13, color: C.textMid, marginTop: 3 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '11px 14px',
  borderRadius: 12,
  border: `1px solid ${C.border}`,
  fontSize: 14,
  color: C.text,
  background: C.bg,
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 500,
  color: C.textMid,
  marginBottom: 6,
  display: 'block',
};

export function Settings() {
  const { user, updateProfile, updatePassword, signOut } = useAuth();

  const email       = user?.email ?? '';
  const currentName = (user?.user_metadata?.full_name as string | undefined) ?? email.split('@')[0] ?? '';

  /* Profile */
  const [name, setName]           = useState(currentName);
  const [profileMsg, setProfileMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveName = async () => {
    if (!name.trim()) return;
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      await updateProfile(name.trim());
      setProfileMsg({ text: 'Name updated', ok: true });
    } catch (e) {
      setProfileMsg({ text: e instanceof Error ? e.message : 'Failed to update', ok: false });
    } finally {
      setSavingProfile(false);
    }
  };

  /* Password */
  const [newPw, setNewPw]         = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMsg, setPwMsg]         = useState<{ text: string; ok: boolean } | null>(null);
  const [savingPw, setSavingPw]   = useState(false);

  const handleChangePassword = async () => {
    if (newPw.length < 6) { setPwMsg({ text: 'Password must be at least 6 characters', ok: false }); return; }
    if (newPw !== confirmPw) { setPwMsg({ text: 'Passwords do not match', ok: false }); return; }
    setSavingPw(true);
    setPwMsg(null);
    try {
      await updatePassword(newPw);
      setPwMsg({ text: 'Password updated', ok: true });
      setNewPw(''); setConfirmPw('');
    } catch (e) {
      setPwMsg({ text: e instanceof Error ? e.message : 'Failed to update', ok: false });
    } finally {
      setSavingPw(false);
    }
  };

  const msgStyle = (ok: boolean): React.CSSProperties => ({
    fontSize: 13,
    color: ink(ok ? C.green : C.red),
    marginTop: 10,
    fontWeight: 500,
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 600 }} className="fade-up">
      <div>
        <div style={pageTitle}>Settings</div>
        <div style={pageSub}>Manage your account and preferences</div>
      </div>

      {/* Profile */}
      <Card>
        <Section title="Profile" subtitle="Update your display name">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: `linear-gradient(135deg,${C.brandMid},${C.gold})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontFamily: FONT.display,
                fontWeight: 600,
                fontSize: 22,
                flexShrink: 0,
              }}
            >
              {name.trim().charAt(0).toUpperCase() || '?'}
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{name || 'No name set'}</div>
              <div style={{ fontSize: 13, color: C.textMid }}>{email}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>Full name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--border-strong)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
              />
            </div>
            <div>
              <label style={labelStyle}>Email</label>
              <input
                value={email}
                disabled
                style={{ ...inputStyle, background: C.bg, color: C.textMid, cursor: 'not-allowed' }}
              />
              <div style={{ fontSize: 12, color: C.textLight, marginTop: 6 }}>
                Email cannot be changed here. Contact support if needed.
              </div>
            </div>
          </div>

          <button
            onClick={handleSaveName}
            disabled={savingProfile || !name.trim()}
            className="btn btn-primary"
            aria-disabled={savingProfile || !name.trim()}
            style={{ marginTop: 20 }}
          >
            {savingProfile ? 'Saving…' : 'Save changes'}
          </button>
          {profileMsg && <div style={msgStyle(profileMsg.ok)}>{profileMsg.ok ? '✓ ' : '✗ '}{profileMsg.text}</div>}
        </Section>
      </Card>

      {/* Security */}
      <Card>
        <Section title="Security" subtitle="Change your password">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>New password</label>
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--border-strong)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
              />
            </div>
            <div>
              <label style={labelStyle}>Confirm new password</label>
              <input
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--border-strong)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
              />
            </div>
          </div>

          <button
            onClick={handleChangePassword}
            disabled={savingPw || !newPw}
            className="btn btn-primary"
            aria-disabled={savingPw || !newPw}
            style={{ marginTop: 20 }}
          >
            {savingPw ? 'Updating…' : 'Update password'}
          </button>
          {pwMsg && <div style={msgStyle(pwMsg.ok)}>{pwMsg.ok ? '✓ ' : '✗ '}{pwMsg.text}</div>}
        </Section>
      </Card>

      {/* Account */}
      <Card>
        <Section title="Account" subtitle="Manage your session">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Sign out</div>
              <div style={{ fontSize: 13, color: C.textMid, marginTop: 2 }}>Sign out of Clarity on this device</div>
            </div>
            <button
              onClick={() => void signOut()}
              className="btn btn-ghost-danger"
              style={{ fontSize: 13 }}
            >
              Sign out
            </button>
          </div>
        </Section>
      </Card>
    </div>
  );
}
