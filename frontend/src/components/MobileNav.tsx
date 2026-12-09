import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import type { Screen } from '../App';

/** Phone-only chrome: a slim top bar and a bottom tab bar. Hidden above 768px
 *  by CSS (.mobile-only), where the sidebar takes over. */

const TABS: { id: Screen; label: string; icon: React.ReactNode }[] = [
  {
    id: 'dashboard',
    label: 'Home',
    icon: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  },
  {
    id: 'transactions',
    label: 'Transactions',
    icon: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  },
  {
    id: 'budgets',
    label: 'Budgets',
    icon: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  },
  {
    id: 'analytics',
    label: 'Statistics',
    icon: <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />,
  },
];

export function MobileTopBar({ onNav, active, onExitDemo }: {
  onNav: (s: Screen) => void;
  active: Screen;
  onExitDemo?: (to: 'landing' | 'signup') => void;
}) {
  const { user } = useAuth();
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email || 'You';
  return (
    <header className="mobile-only mobile-top">
      <Logo size={26} fontSize={19} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ThemeToggle size={34} />
        {onExitDemo ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onExitDemo('signup')}>
            Sign up
          </button>
        ) : (
        <button
          type="button"
          onClick={() => onNav('settings')}
          aria-label="Account settings"
          aria-current={active === 'settings' ? 'page' : undefined}
          className="btn"
          style={{
            width: 34, height: 34, padding: 0, justifyContent: 'center', borderRadius: 99,
            background: 'linear-gradient(135deg, #0f9474, #d4b25a)', color: '#fff', fontWeight: 700, fontSize: 14,
          }}
        >
          {name.charAt(0).toUpperCase()}
        </button>
        )}
      </div>
    </header>
  );
}

export function MobileTabBar({ active, onNav }: { active: Screen; onNav: (s: Screen) => void }) {
  return (
    <nav className="mobile-only mobile-tabs" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onNav(t.id)}
          className={`mobile-tab${active === t.id ? ' is-active' : ''}`}
          aria-current={active === t.id ? 'page' : undefined}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {t.icon}
          </svg>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
