import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { Waves } from './Waves';

type Mode = 'login' | 'signup';

const FEATURES = [
  {
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
    label: 'AI spending insights',
    sub: 'Non-obvious patterns, not averages',
  },
  {
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
      </svg>
    ),
    label: 'Any bank, any CSV',
    sub: 'Auto-detects columns and formats',
  },
  {
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
    label: 'Budget tracking',
    sub: 'Every category, every month',
  },
];

export function AuthPage() {
  const { signIn, signUp } = useAuth();

  const [mode, setMode]         = useState<Mode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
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

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '11px 14px', borderRadius: 10,
    border: '1.5px solid rgba(255,255,255,0.1)', fontSize: 14, color: '#f0f2f5',
    background: 'rgba(255,255,255,0.05)', outline: 'none', boxSizing: 'border-box',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.45)', marginBottom: 6,
    display: 'block', letterSpacing: '0.05em', textTransform: 'uppercase',
  };
  const focusIn  = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = 'rgba(6,182,212,0.55)';
    e.currentTarget.style.boxShadow   = '0 0 0 3px rgba(6,182,212,0.1)';
  };
  const focusOut = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
    e.currentTarget.style.boxShadow   = 'none';
  };

  return (
    <div style={{ height: '100vh', overflow: 'hidden', display: 'flex', fontFamily: "'DM Sans', sans-serif", position: 'relative' }}>

      {/* ── Waves fill the whole screen ── */}
      <Waves backgroundColor="#020617" strokeColor="rgba(6,182,212,0.15)" pointerSize={0.4} />

      {/* ── LEFT — brand panel ── */}
      <div
        style={{
          position: 'relative', zIndex: 10,
          width: '55%', flexShrink: 0,
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
          padding: '0 72px',
        }}
      >
        {/* Radial glow behind content */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
          background: 'radial-gradient(ellipse 60% 60% at 40% 55%, rgba(6,182,212,0.07) 0%, transparent 70%)',
        }} />

        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.7, ease: 'easeOut' }}
          style={{ position: 'relative', zIndex: 1 }}
        >
          {/* Logo — vivid color, not white */}
          <img
            src="/logo.png"
            alt="Clarity Finance Tracker"
            style={{
              width: 220, height: 'auto', marginBottom: 28,
              filter: 'drop-shadow(0 0 18px rgba(6,182,212,0.45)) saturate(2.2) brightness(1.55)',
            }}
          />

          {/* Headline */}
          <div style={{
            fontSize: 40, fontWeight: 800, lineHeight: 1.12,
            letterSpacing: '-0.035em', color: '#fff', marginBottom: 18,
          }}>
            Your finances,<br />
            <span style={{
              backgroundImage: 'linear-gradient(90deg, #22d3ee 0%, #a5f3fc 60%, #c9a84c 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              finally clear.
            </span>
          </div>

          <p style={{
            fontSize: 15, color: 'rgba(255,255,255,0.45)', lineHeight: 1.75,
            maxWidth: 360, marginBottom: 36,
          }}>
            Upload any bank export and get instant categorisation, budget tracking,
            and AI insights — without the spreadsheet grind.
          </p>

          {/* Feature list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.label}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1, duration: 0.5, ease: 'easeOut' }}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}
              >
                <div style={{
                  width: 34, height: 34, borderRadius: 9, flexShrink: 0,
                  background: 'rgba(6,182,212,0.1)',
                  border: '1px solid rgba(6,182,212,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#22d3ee',
                }}>
                  {f.icon}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 2 }}>{f.label}</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.38)' }}>{f.sub}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Vertical divider */}
      <div style={{
        position: 'relative', zIndex: 10, width: 1, flexShrink: 0, alignSelf: 'stretch',
        background: 'linear-gradient(to bottom, transparent 5%, rgba(6,182,212,0.18) 30%, rgba(6,182,212,0.18) 70%, transparent 95%)',
      }} />

      {/* ── RIGHT — auth panel ── */}
      <div
        style={{
          position: 'relative', zIndex: 10, flex: 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '32px 48px',
          background: 'rgba(2,6,23,0.45)',
          backdropFilter: 'blur(2px)',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.65, ease: 'easeOut' }}
          style={{ width: '100%', maxWidth: 400 }}
        >
          <div style={{
            background: 'rgba(2,6,23,0.82)',
            backdropFilter: 'blur(28px)', WebkitBackdropFilter: 'blur(28px)',
            borderRadius: 22, padding: '40px 38px',
            border: '1px solid rgba(6,182,212,0.13)',
            boxShadow: '0 8px 40px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.04) inset',
          }}>

            {done ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 44, marginBottom: 18 }}>📬</div>
                <div style={{ fontSize: 21, fontWeight: 700, color: '#fff', marginBottom: 10 }}>Check your email</div>
                <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, marginBottom: 28 }}>
                  We sent a link to <strong style={{ color: 'rgba(255,255,255,0.8)' }}>{email}</strong>.
                  Click it to activate, then sign in.
                </div>
                <button onClick={() => switchMode('login')} style={{
                  padding: '12px 28px', borderRadius: 12, border: 'none',
                  background: 'linear-gradient(135deg, #06b6d4, #0891b2)',
                  color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                }}>Back to sign in</button>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 28 }}>
                  <div style={{ fontSize: 23, fontWeight: 700, color: '#fff', marginBottom: 4, letterSpacing: '-0.02em' }}>
                    {mode === 'login' ? 'Welcome back' : 'Create your account'}
                  </div>
                  <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.4)' }}>
                    {mode === 'login' ? 'Sign in to your dashboard' : 'Start tracking for free'}
                  </div>
                </div>

                {/* Toggle */}
                <div style={{
                  display: 'flex', background: 'rgba(255,255,255,0.04)', borderRadius: 10,
                  padding: 4, marginBottom: 26, border: '1px solid rgba(255,255,255,0.07)',
                }}>
                  {(['login', 'signup'] as Mode[]).map((m) => (
                    <button key={m} onClick={() => switchMode(m)} style={{
                      flex: 1, padding: '9px 0', borderRadius: 7, border: 'none',
                      background: mode === m ? 'rgba(6,182,212,0.14)' : 'transparent',
                      color: mode === m ? '#22d3ee' : 'rgba(255,255,255,0.38)',
                      fontSize: 13, fontWeight: mode === m ? 600 : 500, cursor: 'pointer',
                      transition: 'background 0.15s, color 0.15s',
                    }}>
                      {m === 'login' ? 'Sign in' : 'Sign up'}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                  {mode === 'signup' && (
                    <div>
                      <label style={labelStyle}>Full name</label>
                      <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Johnson" required style={inputStyle} onFocus={focusIn} onBlur={focusOut} />
                    </div>
                  )}
                  <div>
                    <label style={labelStyle}>Email</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com" required style={inputStyle} onFocus={focusIn} onBlur={focusOut} />
                  </div>
                  <div>
                    <label style={labelStyle}>Password</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••" required style={inputStyle} onFocus={focusIn} onBlur={focusOut} />
                  </div>
                  {mode === 'signup' && (
                    <div>
                      <label style={labelStyle}>Confirm password</label>
                      <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                        placeholder="••••••••" required style={inputStyle} onFocus={focusIn} onBlur={focusOut} />
                    </div>
                  )}

                  {error && (
                    <div style={{
                      background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.25)',
                      borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#fca5a5',
                    }}>{error}</div>
                  )}

                  <button
                    type="submit" disabled={loading}
                    style={{
                      padding: '13px 0', borderRadius: 12, border: 'none', marginTop: 6,
                      background: loading ? 'rgba(255,255,255,0.07)' : 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
                      color: loading ? 'rgba(255,255,255,0.3)' : '#fff',
                      fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      transition: 'opacity 0.15s, transform 0.1s',
                      boxShadow: loading ? 'none' : '0 4px 22px rgba(6,182,212,0.32)',
                    }}
                    onMouseEnter={(e) => { if (!loading) e.currentTarget.style.opacity = '0.87'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
                    onMouseDown={(e)  => { if (!loading) e.currentTarget.style.transform = 'scale(0.985)'; }}
                    onMouseUp={(e)    => { e.currentTarget.style.transform = 'scale(1)'; }}
                  >
                    {loading ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                </form>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
