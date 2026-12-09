import { useState, useRef, useEffect } from 'react';
import { C, FONT, SHADOW } from '../tokens';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import type { Screen } from '../App';

const NAV_ITEMS: { id: Screen; label: string; icon: React.ReactNode }[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </svg>
    ),
  },
  {
    id: 'transactions',
    label: 'Transactions',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <circle cx="3" cy="6" r="1.5" fill="currentColor" />
        <circle cx="3" cy="12" r="1.5" fill="currentColor" />
        <circle cx="3" cy="18" r="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'budgets',
    label: 'Budgets',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    id: 'analytics',
    label: 'Statistics',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
];

const NAV_COLOR: Record<string, string> = {
  dashboard: C.brand,
  transactions: C.blue,
  budgets: C.gold,
  analytics: C.purple,
};

interface SidebarProps {
  active: Screen;
  onNav: (screen: Screen) => void;
  /** Set in demo mode: the account menu offers sign-up and leaving instead. */
  onExitDemo?: (to: 'landing' | 'signup') => void;
}

const SettingsIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export function Sidebar({ active, onNav, onExitDemo }: SidebarProps) {
  const { user, signOut } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isSettings = active === 'settings';

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  const email       = onExitDemo ? 'Sample data' : user?.email ?? '';
  const displayName = onExitDemo ? 'Demo account' : (user?.user_metadata?.full_name as string | undefined) || email.split('@')[0] || 'You';
  const initial     = displayName.charAt(0).toUpperCase();

  return (
    <div
      className="app-sidebar"
      style={{
        width: 232,
        background: C.sidebar,
        borderRight: `1px solid ${C.border}`,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 0 20px',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
      }}
    >
      {/* Logo */}
      <div style={{ padding: '0 14px 28px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Logo size={30} fontSize={21} />
        <ThemeToggle size={32} />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '0 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNav(item.id)}
              className={`nav-item${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span style={{ display: 'flex', color: NAV_COLOR[item.id], opacity: isActive ? 1 : 0.8 }}>
                {item.icon}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* User */}
      <div style={{ padding: '0 12px', position: 'relative' }} ref={menuRef}>
        {/* Sign-out menu */}
        {showMenu && (
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 8px)',
              left: 12,
              right: 12,
              background: C.surface2,
              borderRadius: 14,
              padding: 6,
              boxShadow: SHADOW.float,
              zIndex: 100,
            }}
          >
            {onExitDemo ? (
              <>
                <div style={{ padding: '8px 12px 10px', color: C.textMid, fontSize: 12, lineHeight: 1.5 }}>
                  You're exploring sample data. Changes aren't saved.
                </div>
                <button onClick={() => onExitDemo('signup')} className="menu-item" style={{ marginBottom: 2, fontWeight: 600 }}>
                  Create an account
                </button>
                <button onClick={() => onExitDemo('landing')} className="menu-item">
                  Leave the demo
                </button>
              </>
            ) : (
            <>
            <div style={{ padding: '8px 12px 10px' }}>
              <div style={{ color: C.textLight, fontSize: 11, marginBottom: 2 }}>Signed in as</div>
              <div style={{ color: C.text, fontSize: 12, fontWeight: 600, wordBreak: 'break-all' }}>{email}</div>
            </div>
            <button
              onClick={() => { onNav('settings'); setShowMenu(false); }}
              className="menu-item"
              style={{ marginBottom: 2, background: isSettings ? 'var(--overlay-strong)' : undefined }}
            >
              <SettingsIcon />
              Settings
            </button>
            <button
              onClick={() => { void signOut(); setShowMenu(false); }}
              className="menu-item is-danger"
              style={{ fontWeight: 600 }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Sign out
            </button>
            </>
            )}
          </div>
        )}

        <button
          onClick={() => setShowMenu((v) => !v)}
          className={`nav-item${showMenu ? ' is-active' : ''}`}
          aria-expanded={showMenu}
          style={{ padding: '10px 12px', gap: 10 }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: `linear-gradient(135deg,${C.brandMid},${C.gold})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontFamily: FONT.display,
              fontWeight: 600,
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            {initial}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: C.text, fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {displayName}
            </div>
            <div style={{ color: C.textLight, fontSize: 11, fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {email}
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}
