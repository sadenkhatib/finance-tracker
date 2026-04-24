import { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { TransactionTable } from './components/TransactionTable';
import { Budgets } from './components/Budgets';
import { Analytics } from './components/Analytics';
import { AddModal } from './components/AddModal';
import { useTransactions } from './hooks/useTransactions';
import { C } from './tokens';
import type { Transaction } from './types';

export type Screen = 'dashboard' | 'transactions' | 'budgets' | 'analytics';

function LoadingScreen() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 32 }}>💎</div>
      <div style={{ fontSize: 15, color: C.textMid }}>Loading your finances…</div>
    </div>
  );
}

function Banner({ message, color, bg }: { message: string; color: string; bg: string }) {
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
      {message}
    </div>
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>(() => {
    const saved = localStorage.getItem('clarity_screen');
    return (saved as Screen | null) ?? 'dashboard';
  });
  const [showAdd, setShowAdd] = useState(false);

  const {
    transactions,
    loading,
    uploading,
    error,
    uploadError,
    uploadCSV,
    correctCategory,
    addTransaction,
    removeTransaction,
  } = useTransactions();

  const navigate = (s: Screen) => {
    setScreen(s);
    localStorage.setItem('clarity_screen', s);
  };

  const handleSave = (tx: Omit<Transaction, 'id' | 'corrected'>) => {
    addTransaction(tx);
    setShowAdd(false);
  };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar active={screen} onNav={navigate} />
      <main style={{ flex: 1, overflow: 'auto', padding: '32px 36px' }}>
        {loading ? (
          <LoadingScreen />
        ) : (
          <>
            {error && (
              <Banner
                message={`⚠️ Backend unreachable — ${error}. Make sure the backend is running on port 8000.`}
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
                onAdd={() => setShowAdd(true)}
                onUpload={uploadCSV}
                uploading={uploading}
              />
            )}
            {screen === 'transactions' && (
              <TransactionTable
                transactions={transactions}
                onAdd={() => setShowAdd(true)}
                onDelete={removeTransaction}
                onCorrect={correctCategory}
                onUpload={uploadCSV}
                uploading={uploading}
              />
            )}
            {screen === 'budgets' && <Budgets transactions={transactions} />}
            {screen === 'analytics' && <Analytics transactions={transactions} />}
          </>
        )}
      </main>

      {showAdd && (
        <AddModal onSave={handleSave} onClose={() => setShowAdd(false)} />
      )}
    </div>
  );
}
