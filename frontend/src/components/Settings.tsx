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

interface SettingsProps {
  transactionCount: number;
  /** Deletes the user's data and resolves to how many transactions were removed. */
  onClearData: (includeLearning: boolean) => Promise<number>;
}

export function Settings({ transactionCount, onClearData }: SettingsProps) {
  const { user, updateProfile, updatePassword, signOut, setAiCategorisation } = useAuth();

  /* Privacy: Gemini on/off, stored on the account (on unless switched off) */
  const aiEnabled = user?.user_metadata?.ai_categorisation !== false;
  const [savingAi, setSavingAi] = useState(false);
  const [aiMsg, setAiMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const handleToggleAi = async () => {
    setSavingAi(true);
    setAiMsg(null);
    try {
      await setAiCategorisation(!aiEnabled);
    } catch (e) {
      setAiMsg({ text: e instanceof Error ? e.message : 'Could not save this setting', ok: false });
    } finally {
      setSavingAi(false);
    }
  };

  /* Start over */
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [forgetLearning, setForgetLearning] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [clearMsg, setClearMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const handleClear = async () => {
    setClearing(true);
    setClearMsg(null);
    try {
      const removed = await onClearData(forgetLearning);
      setConfirmingClear(false);
      setClearMsg({
        text: `Deleted ${removed} transaction${removed === 1 ? '' : 's'}${forgetLearning ? ', your corrections and your budgets' : ''}. You can upload a new CSV now.`,
        ok: true,
      });
    } catch (e) {
      setClearMsg({ text: e instanceof Error ? e.message : 'Could not delete your data', ok: false });
    } finally {
      setClearing(false);
    }
  };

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
                background: C.brandMid,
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
                placeholder="Enter your full name"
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
                Your email is the one you signed up with and can't be changed.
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
          {profileMsg && <div style={msgStyle(profileMsg.ok)}>{profileMsg.text}</div>}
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
                placeholder="Enter a new password"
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
                placeholder="Confirm your new password"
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
          {pwMsg && <div style={msgStyle(pwMsg.ok)}>{pwMsg.text}</div>}
        </Section>
      </Card>

      {/* Privacy */}
      <Card>
        <Section title="Privacy" subtitle="What Clarity stores and what it shares">
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
            <div>
              <div id="ai-label" style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Categorise with Gemini</div>
              <div style={{ fontSize: 13, color: C.textMid, marginTop: 2, lineHeight: 1.6, maxWidth: 520 }}>
                {aiEnabled
                  ? "Merchants Clarity's own rules can't place are sent to Google's Gemini to be categorised."
                  : 'Off. Merchants Clarity\u2019s own rules can\u2019t place are filed under Other for you to correct.'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={aiEnabled}
              aria-labelledby="ai-label"
              className={`switch${aiEnabled ? ' is-on' : ''}`}
              onClick={() => void handleToggleAi()}
              disabled={savingAi}
            >
              <span className="switch-knob" />
            </button>
          </div>
          {aiMsg && <div style={msgStyle(aiMsg.ok)}>{aiMsg.text}</div>}

          <div style={{ marginTop: 20, paddingTop: 18, borderTop: `1px solid ${C.border}`, display: 'grid', gap: 12, fontSize: 13, lineHeight: 1.6, color: C.textMid }}>
            <p>
              <strong style={{ color: C.text, fontWeight: 600 }}>What's stored.</strong> The transactions you upload (date,
              description, amount and category), your category corrections and your budgets. They're kept in Clarity's
              database, and only your account can read them.
            </p>
            <p>
              <strong style={{ color: C.text, fontWeight: 600 }}>What Gemini receives.</strong> Only cleaned merchant names,
              such as "Blue Bottle Coffee". Never amounts, dates, account details or your name. Clarity uses Gemini's free
              tier, and Google may use what it receives to improve its products.
            </p>
            <p>
              <strong style={{ color: C.text, fontWeight: 600 }}>Shared merchant list.</strong> When Gemini categorises a
              merchant, the name and category are saved to a list shared by all accounts so it isn't looked up again.
              The list isn't linked to you or your transactions.
            </p>
            <p>Turning Gemini off applies to future uploads. Categories you already have stay as they are.</p>
          </div>
        </Section>
      </Card>

      {/* Your data */}
      <Card>
        <Section title="Your data" subtitle="Start again with an empty account">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Start over</div>
              <div style={{ fontSize: 13, color: C.textMid, marginTop: 2 }}>
                {transactionCount > 0
                  ? `Delete all ${transactionCount} transaction${transactionCount === 1 ? '' : 's'} so you can upload a fresh CSV`
                  : 'There are no transactions in your account'}
              </div>
            </div>
            {!confirmingClear && (
              <button
                onClick={() => { setConfirmingClear(true); setClearMsg(null); }}
                className="btn btn-ghost-danger"
                style={{ fontSize: 13 }}
                disabled={transactionCount === 0}
                aria-disabled={transactionCount === 0}
              >
                Delete my data
              </button>
            )}
          </div>

          {confirmingClear && (
            <div
              role="alertdialog"
              aria-label="Confirm deleting your data"
              style={{ marginTop: 18, padding: 18, borderRadius: 14, background: C.redLight, border: `1px solid ${C.red}33` }}
            >
              <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                Delete all {transactionCount} transaction{transactionCount === 1 ? '' : 's'}?
              </div>
              <div style={{ fontSize: 13, color: C.textMid, marginTop: 4, lineHeight: 1.6 }}>
                This can't be undone. Your account and sign-in stay as they are.
              </div>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginTop: 14, fontSize: 13, color: C.text, cursor: 'pointer', lineHeight: 1.5 }}>
                <input
                  type="checkbox"
                  checked={forgetLearning}
                  onChange={(e) => setForgetLearning(e.target.checked)}
                  style={{ marginTop: 3, accentColor: C.red }}
                />
                <span>
                  Also delete category corrections and budgets
                  <span style={{ display: 'block', color: C.textMid }}>Recommended for a full reset. Your saved category changes and monthly limits will be removed.</span>
                </span>
              </label>
              <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                <button onClick={() => void handleClear()} className="btn btn-danger" disabled={clearing} aria-disabled={clearing} style={{ fontSize: 13 }}>
                  {clearing ? 'Deleting…' : forgetLearning ? 'Delete everything' : 'Delete transactions'}
                </button>
                <button onClick={() => setConfirmingClear(false)} className="btn btn-secondary" disabled={clearing} style={{ fontSize: 13 }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {clearMsg && <div style={msgStyle(clearMsg.ok)}>{clearMsg.text}</div>}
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
