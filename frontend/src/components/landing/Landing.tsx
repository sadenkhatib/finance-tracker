import { useEffect, useRef, useState } from 'react';
import { Logo } from '../Logo';
import { ThemeToggle } from '../ThemeToggle';
import { useTheme } from '../../theme';
import 'devices.css/dist/devices.min.css';
import './landing.css';

const REPO_URL = 'https://github.com/sadenkhatib/finance-tracker';

interface Props {
  onSignIn: () => void;
  onSignUp: () => void;
  /** Opens the app on sample data, no account needed, optionally on a given screen. */
  onDemo: (screen?: FeatureScreen) => void;
}

/* ── Static content ───────────────────────────────────────────── */

export type FeatureScreen = 'transactions' | 'analytics' | 'budgets';

const FEATURES: {
  image: string;
  title: string;
  body: string;
  alt: string;
  cta: string;
  screen: FeatureScreen;
  statsTab?: 'overview' | 'cashflow';
}[] = [
  {
    image: 'transactions',
    title: 'Every transaction, named and sorted',
    body: 'Upload a CSV from any bank. Clarity works out who each charge was from, files it under a category and flags anything far above your usual. Fix a category once and it sticks for that merchant in every upload after.',
    alt: 'The Transactions page, listing categorised transactions with money in, money out and net totals',
    cta: 'Open transactions in the demo',
    screen: 'transactions',
  },
  {
    image: 'statistics',
    title: 'Patterns, not just totals',
    body: 'See how this month compares with your usual one, how much more you spend in the week after payday, and where the money goes by category over the last seven months.',
    alt: 'The Statistics overview, with this month against the usual, the payday effect and a seven-month trend',
    cta: 'Open statistics in the demo',
    screen: 'analytics',
    statsTab: 'overview',
  },
  {
    image: 'budgets',
    title: 'Budgets that keep up',
    body: 'Set a monthly limit for each category. Bars fill as you spend, and anything over its limit is called out with how much it went over.',
    alt: 'The Budgets page, with total budget, spending and a progress bar for each category',
    cta: 'Open budgets in the demo',
    screen: 'budgets',
  },
  {
    image: 'cashflow',
    title: 'Know what you actually keep',
    body: "Money in, money out and what's left, month by month, plus how many months of spending your savings would cover.",
    alt: 'The Cashflow tab, with income and spending bars, the amount kept each month and a monthly breakdown',
    cta: 'Open cashflow in the demo',
    screen: 'analytics',
    statsTab: 'cashflow',
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Which banks does it work with?',
    a: "Any bank that lets you export a CSV. Clarity reads the header row, the date format and the sign convention, so a Chase export, a Monzo export and a credit-union export all land in the same shape without you mapping columns.",
  },
  {
    q: 'Do I have to connect my bank account?',
    a: 'No. There are no bank logins and no third-party aggregators. You download a CSV from your bank and upload it here. Nothing is pulled from your accounts automatically.',
  },
  {
    q: 'How are transactions categorised?',
    a: "Free rules go first: your own past corrections, then the card's merchant code if the file has one, then keyword patterns. Only what's left over is sent to Gemini in small batches, and each merchant is cached so it's never looked up twice.",
  },
  {
    q: 'What happens when it gets a category wrong?',
    a: 'Change it in the table. Clarity remembers the correction and applies it to that merchant in every future upload, before any other rule runs.',
  },
  {
    q: 'Is it free?',
    a: "Yes. It's an open-source personal project, and the code is on GitHub if you'd rather run it yourself.",
  },
];

/* ── Small pieces ─────────────────────────────────────────────── */

const Check = () => (
  <span className="lp-check" aria-hidden="true">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
  </span>
);

const Plus = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);

/* Natural size of the device group, in devices.css pixels; the whole group is scaled to fit. */
const STAGE_W = 800;
const STAGE_H = 474;

/** Real screenshots of the demo on a MacBook Pro and an iPhone (devices.css frames), swapped with the theme. */
function HeroPreview() {
  const [theme] = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(Math.min(1.1, entry.contentRect.width / STAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className="dv"
      style={{ height: STAGE_H * scale }}
      role="img"
      aria-label="Clarity on a MacBook and an iPhone, showing the dashboard with sample data"
    >
      <div className="dv-stage" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
        <div className="device device-macbook-pro dv-laptop">
          <div className="device-frame">
            <img className="device-screen" src={`/previews/laptop-${theme}.webp`} alt="" decoding="async" />
          </div>
          <div className="device-stripe" />
          <div className="device-header" />
          <div className="device-sensors" />
          <div className="device-btns" />
          <div className="device-power" />
        </div>

        <div className="device device-iphone-14-pro device-silver dv-phone">
          <div className="device-frame">
            <img className="device-screen" src={`/previews/phone-${theme}.webp`} alt="" loading="lazy" decoding="async" />
          </div>
          <div className="device-stripe" />
          <div className="device-header" />
          <div className="device-sensors" />
          <div className="device-btns" />
          <div className="device-power" />
          <div className="device-home" />
        </div>
      </div>
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────── */

export function Landing({ onSignIn, onSignUp, onDemo }: Props) {
  const [theme] = useTheme();

  /** Opens the demo straight on the tab a feature row shows (Statistics reads its tab when it mounts). */
  const openDemoAt = (screen: FeatureScreen, statsTab?: 'overview' | 'cashflow') => {
    if (statsTab) localStorage.setItem('clarity_stats_tab', statsTab);
    onDemo(screen);
  };
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 8);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="lp" ref={scroller}>
      <header className={`lp-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="lp-wrap lp-nav-inner">
          <a href="#top" aria-label="Clarity home" style={{ color: 'var(--text)', textDecoration: 'none', borderRadius: 10 }}>
            <Logo size={28} fontSize={20} />
          </a>
          <nav className="lp-nav-links" aria-label="Sections">
            <a href="#features">Features</a>
            <a href="#privacy">Privacy</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="lp-nav-actions">
            <ThemeToggle />
            <button type="button" className="lp-link-btn" onClick={onSignIn}>Sign in</button>
            <button type="button" className="btn btn-primary" onClick={onSignUp}>Get started</button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1 className="lp-h1">Drop in a bank export. Get your spending, sorted.</h1>
              <p className="lp-lead">
                Clarity reads a CSV from any bank, cleans up merchant names, sorts every transaction into a
                category and points out the patterns you wouldn't spot in a spreadsheet.
              </p>
              <div className="lp-ctas">
                <button type="button" className="btn btn-primary" onClick={onSignUp}>Create a free account</button>
                <button type="button" className="btn btn-secondary" onClick={() => onDemo()}>Try the demo</button>
              </div>
              <p className="lp-banks">
                <strong>No bank login needed.</strong> Works with exports from Chase, Monzo, Revolut, Amex,
                Barclays and anything else that gives you a CSV.
              </p>
            </div>
            <HeroPreview />
          </div>
        </section>

        {/* Features: real screenshots of each tab, alternating sides */}
        <section className="lp-section" id="features">
          <div className="lp-wrap">
            <h2 className="lp-h2">Features</h2>
            <p className="lp-sub">Everything below is the real app, running on the sample data from the demo.</p>
            <div className="lp-features">
              {FEATURES.map((f) => (
                <article className="lp-feature" key={f.image}>
                  <img
                    className="lp-feature-shot"
                    src={`/previews/feature-${f.image}-${theme}.webp`}
                    width={1600}
                    height={1000}
                    alt={f.alt}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="lp-feature-copy">
                    <h3>{f.title}</h3>
                    <p>{f.body}</p>
                    <button type="button" className="lp-feature-link" onClick={() => openDemoAt(f.screen, f.statsTab)}>
                      {f.cta}
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section className="lp-section" id="privacy">
          <div className="lp-wrap lp-split">
            <div>
              <h2 className="lp-h2">Your statements stay yours.</h2>
              <p className="lp-sub">Clarity was built for one person's own finances first, so it asks for as little as it can.</p>
              <ul className="lp-checks">
                <li><Check /><span><strong>No bank credentials.</strong> You upload a file; Clarity never logs in to your bank.</span></li>
                <li><Check /><span><strong>Private by account.</strong> Row-level security means only your account can read your transactions.</span></li>
                <li><Check /><span><strong>Minimal AI use.</strong> Only unrecognised merchant names are sent to Gemini, never amounts, dates or account numbers.</span></li>
                <li><Check /><span><strong>Open source.</strong> Every line is public, so you can check all of this yourself.</span></li>
              </ul>
            </div>
            <div className="lp-surface" style={{ padding: 28 }}>
              <div style={{ fontSize: 13, color: 'var(--text-light)', marginBottom: 14 }}>What gets sent to Gemini for one upload</div>
              <pre style={{
                margin: 0, padding: 18, borderRadius: 14, background: 'var(--bg)', border: '1px solid var(--border)',
                fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontSize: 13, lineHeight: 1.8,
                color: 'var(--text-mid)', overflowX: 'auto',
              }}>{`[
  "SQ *BLUE BOTTLE COFFE",
  "TST* LOCAL TAQUERIA 22",
  "PADDLE.NET* SOFTWARE"
]`}</pre>
              <div style={{ fontSize: 13, color: 'var(--text-mid)', marginTop: 14, lineHeight: 1.6 }}>
                Three merchant names out of 95 rows. The rest were named by free rules, and these three are cached for next time.
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="lp-section" id="faq">
          <div className="lp-wrap">
            <div className="lp-center">
              <h2 className="lp-h2">Questions</h2>
            </div>
            <div className="lp-faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}<Plus /></summary>
                  <div className="lp-faq-a">{f.a}</div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="lp-wrap" style={{ paddingTop: 24 }}>
          <div className="lp-surface lp-cta">
            <h2 className="lp-h2" style={{ margin: '0 auto' }}>See last month clearly in about a minute.</h2>
            <p className="lp-sub" style={{ margin: '16px auto 0' }}>Create an account, upload one CSV, and the dashboard fills itself in.</p>
            <div className="lp-ctas" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={onSignUp}>Create a free account</button>
              <button type="button" className="btn btn-secondary" onClick={() => onDemo()}>Try the demo first</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-footer-grid">
            <div>
              <Logo size={26} fontSize={18} />
              <p style={{ marginTop: 14, fontSize: 14, lineHeight: 1.7, color: 'var(--text-mid)', maxWidth: 320 }}>
                A personal finance dashboard for people who'd rather not build the spreadsheet.
              </p>
            </div>
            <div>
              <h4>Product</h4>
                <a href="#features">Features</a>
              <a href="#privacy">Privacy</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <h4>Account</h4>
              <button type="button" className="lp-foot-link" onClick={onSignIn}>Sign in</button>
              <button type="button" className="lp-foot-link" onClick={onSignUp}>Create an account</button>
              <button type="button" className="lp-foot-link" onClick={() => onDemo()}>Try the demo</button>
              <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub</a>
            </div>
          </div>
          <div className="lp-footer-base">
            <span>© {new Date().getFullYear()} Clarity</span>
            <span>Built with React, FastAPI and Supabase</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
