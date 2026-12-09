import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './components/AuthPage';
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
import type { NewTransaction } from './types';

export type Screen = 'dashboard' | 'transactions' | 'budgets' | 'analytics' | 'settings';

function LoadingScreen() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 32 }}>💎</div>
      <div style={{ fontSize: 15, color: C.textMid }}>Loading your finances…</div>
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
        borderRadius: 12,
        padding: '12px 18px',
        fontSize: 14,
        color,
        marginBottom: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          style={{
            background: 'transparent',
            border: `1px solid ${color}66`,
            borderRadius: 8,
            color,
            fontSize: 13,
            fontWeight: 600,
            padding: '4px 12px',
            cursor: 'pointer',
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
  if (!user)   return <AuthPage />;

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar active={screen} onNav={navigate} />
      <main style={{ flex: 1, overflow: 'auto', padding: '32px 36px' }}>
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
