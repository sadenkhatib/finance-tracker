import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './components/AuthPage';
import type { Mode } from './components/AuthPage';
import { Landing } from './components/landing/Landing';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { TransactionTable } from './components/TransactionTable';
import { Budgets } from './components/Budgets';
import { Analytics } from './components/Analytics';
import { Settings } from './components/Settings';
import { AddModal } from './components/AddModal';
import { useTransactions } from './hooks/useTransactions';
import { useAnalytics } from './hooks/useAnalytics';
import { C } from './tokens';
import { LogoMark } from './components/Logo';
import type { NewTransaction } from './types';

export type Screen = 'dashboard' | 'transactions' | 'budgets' | 'analytics' | 'settings';

function LoadingScreen() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: '60vh', flexDirection: 'column', gap: 16 }}>
      <div style={{ color: C.text, animation: 'pulse 1.4s ease-in-out infinite' }}>
        <LogoMark size={40} />
      </div>
      <div style={{ fontSize: 14, color: C.textMid }}>Loading your finances…</div>
    </div>
  );
}

function Banner({
  message,
  color,
  bg,
  onRetry,
}: {
  message: string;
  color: string;
  bg: string;
  onRetry?: () => void;
}) {
  return (
    <div
      style={{
        background: bg,
        border: `1px solid ${color}33`,
        borderRadius: 14,
        padding: '12px 16px',
        fontSize: 14,
        color,
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn"
          style={{
            background: 'transparent',
            boxShadow: `inset 0 0 0 1px ${color}66`,
            borderRadius: 8,
            color,
            fontSize: 13,
            padding: '6px 12px',
            flexShrink: 0,
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

function AppShell() {
  const { user, loading } = useAuth();

  const [screen, setScreen] = useState<Screen>(() => {
    const saved = localStorage.getItem('clarity_screen');
    return (saved as Screen | null) ?? 'dashboard';
  });
  const [showAdd, setShowAdd] = useState(false);
  // Signed-out view: the landing page, or the sign-in screen in a given mode.
  const [publicView, setPublicView] = useState<'landing' | Mode>('landing');

  const {
    transactions,
    loading: txLoading,
    uploading,
    error,
    uploadError,
    actionError,
    refresh,
    uploadCSV,
    correctCategory,
    addTransaction,
    removeTransaction,
  } = useTransactions(user?.id ?? null);
  const analytics = useAnalytics(transactions);

  const navigate = (s: Screen) => {
    setScreen(s);
    localStorage.setItem('clarity_screen', s);
  };

  const handleSave = async (tx: NewTransaction) => {
    await addTransaction(tx);
    setShowAdd(false);
  };

  if (loading) return <LoadingScreen />;
  if (!user) {
    return publicView === 'landing'
      ? <Landing onSignIn={() => setPublicView('login')} onSignUp={() => setPublicView('signup')} />
      : <AuthPage key={publicView} initialMode={publicView} onBack={() => setPublicView('landing')} />;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: C.bg }}>
      <Sidebar active={screen} onNav={navigate} />
      <main style={{ flex: 1, overflow: 'auto', padding: '32px 40px 48px' }}>
        {txLoading ? (
          <LoadingScreen />
        ) : (
          <>
            {error && (
              <Banner
                message={
                  error.toLowerCase().includes('failed to fetch') ||
                  error.toLowerCase().includes('load failed') ||
                  error.includes('000')
                    ? '⚠️ Backend unreachable — run npm run dev to start it.'
                    : `⚠️ ${error}`
                }
                color={C.red}
                bg={C.redLight}
                onRetry={refresh}
              />
            )}
            {actionError && (
              <Banner
                message={`⚠️ ${actionError}`}
                color={C.red}
                bg={C.redLight}
              />
            )}
            {uploadError && (
              <Banner
                message={`⚠️ Upload failed — ${uploadError}`}
                color={C.red}
                bg={C.redLight}
              />
            )}
            {uploading && (
              <Banner
                message="⏳ Processing your CSV…"
                color={C.blue}
                bg={C.blueLight}
              />
            )}

            {screen === 'dashboard' && (
              <Dashboard
                transactions={transactions}
                analytics={analytics}
                onAdd={() => setShowAdd(true)}
                onUpload={uploadCSV}
                uploading={uploading}
                onViewAll={() => navigate('transactions')}
              />
            )}
            {screen === 'transactions' && (
              <TransactionTable
                transactions={transactions}
                analytics={analytics}
                onAdd={() => setShowAdd(true)}
                onDelete={removeTransaction}
                onCorrect={correctCategory}
                onUpload={uploadCSV}
                uploading={uploading}
              />
            )}
            {screen === 'budgets'      && <Budgets transactions={transactions} />}
            {screen === 'analytics'    && <Analytics transactions={transactions} analytics={analytics} />}
            {screen === 'settings'     && <Settings />}
          </>
        )}
      </main>

      {showAdd && (
        <AddModal onSave={handleSave} onClose={() => setShowAdd(false)} />
      )}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
