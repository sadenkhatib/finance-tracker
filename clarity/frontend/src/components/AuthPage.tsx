import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { C } from '../tokens';

type Mode = 'login' | 'signup';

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
    setMode(m);
    setError(null);
    setDone(false);
    setPassword('');
    setConfirm('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (!fullName.trim()) { setError('Please enter your name'); return; }
      if (password !== confirm) { setError('Passwords do not match'); return; }
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(email, password, fullName.trim());
        setDone(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 10,
    border: `1.5px solid ${C.border}`,
    fontSize: 14,
    color: C.text,
    background: '#fff',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 600,
    color: C.textMid,
    marginBottom: 6,
    display: 'block',
  };

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: "'DM Sans', sans-serif" }}>
      {/* Left — dark brand panel */}
      <div
        style={{
          width: '42%',
          background: C.sidebar,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '64px 56px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 48 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: 'linear-gradient(135deg,#3b82f6,#06b6d4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
            }}
          >
            💎
          </div>
          <div style={{ color: '#fff', fontSize: 22, fontWeight: 700, letterSpacing: -0.4 }}>
            Clarity
          </div>
        </div>

        <div style={{ color: '#fff', fontSize: 32, fontWeight: 700, lineHeight: 1.25, marginBottom: 16 }}>
          Your finances,<br />finally clear.
        </div>
        <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 15, lineHeight: 1.65, maxWidth: 320 }}>
          Upload any bank CSV, get instant categorisation, track budgets, and spot spending patterns automatically.
        </div>

        <div style={{ marginTop: 56, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {[
            { icon: '📊', text: 'Automatic transaction categorisation' },
            { icon: '🎯', text: 'Budget tracking across all categories' },
            { icon: '💡', text: 'AI-powered spending insights' },
          ].map((f) => (
            <div key={f.text} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 17,
                  flexShrink: 0,
                }}
              >
                {f.icon}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: 14 }}>{f.text}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right — form panel */}
      <div
        style={{
          flex: 1,
          background: C.bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
        }}
      >
        <div style={{ width: '100%', maxWidth: 400 }}>
          {done ? (
            /* Sign-up confirmation */
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 20 }}>📬</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: C.text, marginBottom: 10 }}>
                Check your email
              </div>
              <div style={{ fontSize: 15, color: C.textMid, lineHeight: 1.6, marginBottom: 28 }}>
                We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account, then come back and sign in.
              </div>
              <button
                onClick={() => switchMode('login')}
                style={{
                  padding: '12px 28px',
                  borderRadius: 12,
                  border: 'none',
                  background: C.navy,
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 32 }}>
                <div style={{ fontSize: 26, fontWeight: 700, color: C.text, marginBottom: 6 }}>
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </div>
                <div style={{ fontSize: 14, color: C.textMid }}>
                  {mode === 'login'
                    ? 'Sign in to access your dashboard'
                    : 'Start tracking your finances for free'}
                </div>
              </div>

              {/* Mode toggle */}
              <div
                style={{
                  display: 'flex',
                  background: '#e8edf3',
                  borderRadius: 10,
                  padding: 4,
                  marginBottom: 28,
                }}
              >
                {(['login', 'signup'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => switchMode(m)}
                    style={{
                      flex: 1,
                      padding: '9px 0',
                      borderRadius: 8,
                      border: 'none',
                      background: mode === m ? '#fff' : 'transparent',
                      color: mode === m ? C.text : C.textMid,
                      fontSize: 13,
                      fontWeight: mode === m ? 600 : 500,
                      cursor: 'pointer',
                      boxShadow: mode === m ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                      transition: 'all 0.15s',
                    }}
                  >
                    {m === 'login' ? 'Sign in' : 'Sign up'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {mode === 'signup' && (
                  <div>
                    <label style={labelStyle}>Full name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Johnson"
                      required
                      style={inputStyle}
                      onFocus={(e) => (e.currentTarget.style.borderColor = C.blue)}
                      onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
                    />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    style={inputStyle}
                    onFocus={(e) => (e.currentTarget.style.borderColor = C.blue)}
                    onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    style={inputStyle}
                    onFocus={(e) => (e.currentTarget.style.borderColor = C.blue)}
                    onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
                  />
                </div>

                {mode === 'signup' && (
                  <div>
                    <label style={labelStyle}>Confirm password</label>
                    <input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="••••••••"
                      required
                      style={inputStyle}
                      onFocus={(e) => (e.currentTarget.style.borderColor = C.blue)}
                      onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
                    />
                  </div>
                )}

                {error && (
                  <div
                    style={{
                      background: C.redLight,
                      border: `1px solid ${C.red}33`,
                      borderRadius: 10,
                      padding: '10px 14px',
                      fontSize: 13,
                      color: C.red,
                    }}
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    padding: '13px 0',
                    borderRadius: 12,
                    border: 'none',
                    background: loading ? C.textLight : C.navy,
                    color: '#fff',
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    marginTop: 4,
                    transition: 'background 0.15s',
                  }}
                >
                  {loading ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
