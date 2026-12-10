import { lazy, Suspense, useEffect, useState } from 'react';
import { DemoBar } from './components/DemoBar';
import { enterDemo, leaveDemo, useDemo } from './demo/demoMode';
import { MobileTabBar, MobileTopBar } from './components/MobileNav';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { Mode } from './components/AuthPage';
import { Landing } from './components/landing/Landing';
import { Sidebar } from './components/Sidebar';
import { AddModal } from './components/AddModal';
import { useTransactions } from './hooks/useTransactions';
import type { UploadSummary } from './hooks/useTransactions';
import { useAnalytics } from './hooks/useAnalytics';
import { C } from './tokens';
import { LogoMark } from './components/Logo';
import type { NewTransaction } from './types';

// Screens load on demand, so the landing page doesn't download the charts or sign-in animation.
const AuthPage = lazy(() => import('./components/AuthPage').then((m) => ({ default: m.AuthPage })));
const Dashboard = lazy(() => import('./components/Dashboard').then((m) => ({ default: m.Dashboard })));
const TransactionTable = lazy(() => import('./components/TransactionTable').then((m) => ({ default: m.TransactionTable })));
const Budgets = lazy(() => import('./components/Budgets').then((m) => ({ default: m.Budgets })));
const Statistics = lazy(() => import('./components/statistics/Statistics').then((m) => ({ default: m.Statistics })));
const Settings = lazy(() => import('./components/Settings').then((m) => ({ default: m.Settings })));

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

const TOAST_MS = 8000;

/** Pops up after an upload: what was added, and a Gemini reminder linking to the switch.
 *  Disappears on its own after a few seconds; hovering or focusing it holds it open. */
function UploadToast({
  summary,
  aiEnabled,
  onOpenSettings,
  onDismiss,
}: {
  summary: UploadSummary;
  aiEnabled: boolean;
  onOpenSettings: () => void;
  onDismiss: () => void;
}) {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(onDismiss, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [held, onDismiss, summary]);

  const { added, other, noIncome } = summary;
  const addedText = added === 0
    ? 'No new transactions'
    : `Added ${added} transaction${added === 1 ? '' : 's'}`;
  const detail = added === 0
    ? 'Everything in this file was already uploaded.'
    : aiEnabled
      ? "Merchant names Clarity couldn't categorise on its own were sent to Google's Gemini."
      : `Gemini is off, so ${other} ${other === 1 ? 'was' : 'were'} filed under Other.`;

  return (
    <div
      role="status"
      className="toast"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: C.text }}>{addedText}</div>
        <div style={{ color: C.textMid, marginTop: 2 }}>{detail}</div>
        {added > 0 && noIncome && (
          <div style={{ color: C.textMid, marginTop: 6 }}>
            No paychecks in this file, so it's likely a credit card. Add your checking account's CSV to see income and savings.
          </div>
        )}
        {added > 0 && (
          <button type="button" className="text-link" style={{ marginTop: 8 }} onClick={onOpenSettings}>
            Gemini settings
          </button>
        )}
      </div>
      <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Dismiss">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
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
  const demo = useDemo();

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
    clearAll,
    lastUpload,
    dismissUpload,
  } = useTransactions(demo ? 'demo' : user?.id ?? null);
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
  const exitDemo = (to: 'landing' | 'signup') => {
    leaveDemo();
    setPublicView(to);
  };

  if (!user && !demo) {
    return publicView === 'landing'
      ? <Landing onSignIn={() => setPublicView('login')} onSignUp={() => setPublicView('signup')} onDemo={(s) => { navigate(s ?? 'dashboard'); enterDemo(); }} />
      : (
        <Suspense fallback={<LoadingScreen />}>
          <AuthPage key={publicView} initialMode={publicView} onBack={() => setPublicView('landing')} />
        </Suspense>
      );
  }

  return (
    <div className="app-frame" style={{ background: C.bg }}>
    {demo && <DemoBar onSignUp={() => exitDemo('signup')} onExit={() => exitDemo('landing')} />}
    <div className="app-shell">
      <Sidebar active={screen} onNav={navigate} onExitDemo={demo ? exitDemo : undefined} />
      <MobileTopBar active={screen} onNav={navigate} onExitDemo={demo ? exitDemo : undefined} />
      <main className="app-main">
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
                    ? 'Backend unreachable. Run npm run dev to start it.'
                    : error
                }
                color={C.red}
                bg={C.redLight}
                onRetry={refresh}
              />
            )}
            {actionError && (
              <Banner
                message={actionError}
                color={C.red}
                bg={C.redLight}
              />
            )}
            {uploadError && (
              <Banner
                message={`Upload failed: ${uploadError}`}
                color={C.red}
                bg={C.redLight}
              />
            )}
            {lastUpload && !uploading && (
              <UploadToast
                summary={lastUpload}
                aiEnabled={user?.user_metadata?.ai_categorisation !== false}
                onOpenSettings={() => { dismissUpload(); navigate('settings'); }}
                onDismiss={dismissUpload}
              />
            )}
            {uploading && (
              <Banner
                message="Processing your CSV…"
                color={C.blue}
                bg={C.blueLight}
              />
            )}

            <Suspense fallback={<LoadingScreen />}>
            {screen === 'dashboard' && (
              <Dashboard
                transactions={transactions}
                analytics={analytics}
                onAdd={() => setShowAdd(true)}
                onUpload={uploadCSV}
                uploading={uploading}
                onViewAll={() => navigate('transactions')}
                onOpenSettings={() => navigate('settings')}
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
                onOpenSettings={() => navigate('settings')}
              />
            )}
            {screen === 'budgets'      && <Budgets transactions={transactions} />}
            {screen === 'analytics'    && <Statistics transactions={transactions} analytics={analytics} onUpload={uploadCSV} uploading={uploading} />}
            {screen === 'settings'     && <Settings transactionCount={transactions.length} onClearData={clearAll} />}
            </Suspense>
          </>
        )}
      </main>

      <MobileTabBar active={screen} onNav={navigate} />

      {showAdd && (
        <AddModal onSave={handleSave} onClose={() => setShowAdd(false)} />
      )}
    </div>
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
