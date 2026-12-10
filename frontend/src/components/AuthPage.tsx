import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { C, FONT, ink } from '../tokens';
import './landing/landing.css';

export type Mode = 'login' | 'signup';

interface Props {
  initialMode?: Mode;
  onBack: () => void;
}

const icons = {
  user: <path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
};

function FieldIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 13, fontWeight: 500, color: C.textMid, marginBottom: 7, display: 'block',
};

export function AuthPage({ initialMode = 'login', onBack }: Props) {
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [mode, setMode]         = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [done, setDone]         = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m); setError(null); setDone(false); setPassword(''); setConfirm('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'signup') {
      if (!fullName.trim()) { setError('Please enter your name'); return; }
      if (password !== confirm) { setError('Passwords do not match'); return; }
    }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      if (mode === 'login') { await signIn(email, password); }
      else { await signUp(email, password, fullName.trim()); setDone(true); }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally { setLoading(false); }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle(); // navigates away on success
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
      setGoogleLoading(false);
    }
  };

  const busy = loading || googleLoading;

  return (
    <div className="au">
      <div className="au-top">
        <button type="button" onClick={onBack} className="nav-item" style={{ width: 'auto', padding: '8px 12px', gap: 8 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Home
        </button>
        <ThemeToggle />
      </div>

      <main className="au-main">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="lp-surface au-card"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 26, color: C.text }}>
            <Logo size={32} fontSize={22} />
          </div>

          {done ? (
            <div style={{ textAlign: 'center' }}>
              <div style={{
                width: 52, height: 52, borderRadius: 16, margin: '0 auto 18px', background: C.brandLight, color: C.brand,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons.mail}</svg>
              </div>
              <h1 style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 600, color: C.text, marginBottom: 10, letterSpacing: '-0.03em' }}>Check your email</h1>
              <p style={{ fontSize: 14, color: C.textMid, lineHeight: 1.7, marginBottom: 28 }}>
                We sent a link to <strong style={{ color: C.text }}>{email}</strong>.
                Open it to activate your account, then sign in.
              </p>
              <button onClick={() => switchMode('login')} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '13px 0' }}>
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <div style={{ textAlign: 'center', marginBottom: 26 }}>
                <h1 style={{ fontFamily: FONT.display, fontSize: 26, fontWeight: 600, color: C.text, letterSpacing: '-0.035em', lineHeight: 1.15 }}>
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h1>
                <p style={{ fontSize: 14, color: C.textMid, marginTop: 8 }}>
                  {mode === 'login' ? 'Sign in to see your dashboard.' : 'Free, and no bank login needed.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={busy}
                aria-disabled={busy}
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'center', padding: '13px 0', fontSize: 15, gap: 10 }}
              >
                <GoogleMark />
                {googleLoading ? 'Opening Google…' : 'Continue with Google'}
              </button>

              <div className="au-divider">or with email</div>

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="au-name" style={labelStyle}>Full name</label>
                    <div className="au-input-wrap">
                      <FieldIcon name="user" />
                      <input id="au-name" className="field" type="text" autoComplete="name" value={fullName}
                        onChange={(e) => setFullName(e.target.value)} placeholder="Enter your full name" required />
                    </div>
                  </div>
                )}
                <div>
                  <label htmlFor="au-email" style={labelStyle}>Email</label>
                  <div className="au-input-wrap">
                    <FieldIcon name="mail" />
                    <input id="au-email" className="field" type="email" autoComplete="email" value={email}
                      onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" required />
                  </div>
                </div>
                <div>
                  <label htmlFor="au-pass" style={labelStyle}>Password</label>
                  <div className="au-input-wrap">
                    <FieldIcon name="lock" />
                    <input id="au-pass" className="field" type="password" value={password}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'login' ? 'Enter your password' : 'Create a password'} required />
                  </div>
                </div>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="au-confirm" style={labelStyle}>Confirm password</label>
                    <div className="au-input-wrap">
                      <FieldIcon name="lock" />
                      <input id="au-confirm" className="field" type="password" autoComplete="new-password" value={confirm}
                        onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm your password" required />
                    </div>
                  </div>
                )}

                {error && (
                  <div role="alert" style={{
                    background: C.redLight, border: `1px solid ${C.red}40`,
                    borderRadius: 10, padding: '10px 14px', fontSize: 13, color: ink(C.red), lineHeight: 1.5,
                  }}>{error}</div>
                )}

                <button
                  type="submit" disabled={busy}
                  className="btn btn-primary"
                  aria-disabled={busy}
                  style={{ justifyContent: 'center', padding: '14px 0', marginTop: 6, fontSize: 15 }}
                >
                  {loading ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign in' : 'Create account'}
                </button>
              </form>

              <div className="au-switch">
                {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
                <button type="button" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}>
                  {mode === 'login' ? 'Sign up' : 'Sign in'}
                </button>
              </div>
              <p className="au-legal">
                By continuing, you agree to the <a href="/terms">terms</a> and{' '}
                <a href="/privacy">privacy policy</a>.
              </p>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
