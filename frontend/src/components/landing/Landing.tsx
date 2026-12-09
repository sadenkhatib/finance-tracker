import { useEffect, useRef, useState } from 'react';
import { Logo } from '../Logo';
import { ThemeToggle } from '../ThemeToggle';
import { useTheme } from '../../theme';
import { CAT_META, C, FONT, ink } from '../../tokens';
import type { Category } from '../../types';
import 'devices.css/dist/devices.min.css';
import './landing.css';

const REPO_URL = 'https://github.com/sadenkhatib/finance-tracker';

interface Props {
  onSignIn: () => void;
  onSignUp: () => void;
  /** Opens the app on sample data, no account needed. */
  onDemo: () => void;
}

/* ── Static content ───────────────────────────────────────────── */

const PIPELINE: { raw: string; merchant: string; cat: Category; layer: string }[] = [
  { raw: 'POS 4471 WHOLEFDS MKT #10234 CHICAGO IL', merchant: 'Whole Foods', cat: 'Groceries', layer: 'Keyword rule' },
  { raw: 'UBER *TRIP HELP.UBER.COM CA 09/14',      merchant: 'Uber',        cat: 'Transport', layer: 'Keyword rule' },
  { raw: 'SQ *BLUE BOTTLE COFFE 8774174',            merchant: 'Blue Bottle', cat: 'Dining',    layer: 'Gemini, cached' },
  { raw: 'RECURRING PYMT NETFLIX.COM 866-579',      merchant: 'Netflix',     cat: 'Subscriptions', layer: 'Your correction' },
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

function CatPill({ cat }: { cat: Category }) {
  const color = CAT_META[cat].color;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 99,
      fontSize: 12, fontWeight: 600, color: ink(color), background: `${color}1f`, whiteSpace: 'nowrap',
    }}>
      <span style={{ width: 6, height: 6, borderRadius: 99, background: color }} />
      {cat}
    </span>
  );
}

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
            <img className="device-screen" src={`/previews/laptop-${theme}.webp`} alt="" decoding="async" fetchPriority="high" />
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
            <a href="#how">How it works</a>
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
                <button type="button" className="btn btn-secondary" onClick={onDemo}>Try the demo</button>
              </div>
              <p className="lp-banks">
                <strong>No bank login needed.</strong> Works with exports from Chase, Monzo, Revolut, Amex,
                Barclays and anything else that gives you a CSV.
              </p>
            </div>
            <HeroPreview />
          </div>
        </section>

        {/* Pipeline */}
        <section className="lp-section" id="how">
          <div className="lp-wrap">
            <h2 className="lp-h2">Bank statements are written for banks. Clarity rewrites them for you.</h2>
            <p className="lp-sub">
              Every row goes through the cheapest rule that can name it. Your own corrections win, keyword
              rules catch the obvious ones, and Gemini only sees what's left.
            </p>
            <div className="lp-surface lp-pipe" role="table" aria-label="Example transactions before and after">
              <div className="lp-pipe-row lp-pipe-head" role="row">
                <span role="columnheader">What your bank sends</span><span />
                <span role="columnheader">What you see</span>
                <span role="columnheader">Named by</span>
              </div>
              {PIPELINE.map((p) => (
                <div className="lp-pipe-row" role="row" key={p.raw}>
                  <span className="lp-raw" role="cell" title={p.raw}>{p.raw}</span>
                  <span className="lp-arrow" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </span>
                  <span role="cell" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: 15 }}>{p.merchant}</span>
                    <CatPill cat={p.cat} />
                  </span>
                  <span className="lp-layer" role="cell">{p.layer}</span>
                </div>
              ))}
            </div>

            <div className="lp-steps">
              {[
                { t: 'Export a CSV', d: "Download your statement from your bank's website or app. Any date range works." },
                { t: 'Upload it', d: 'Clarity detects the columns, date format and currency, then categorises every row in seconds.' },
                { t: 'Fix and forget', d: "Correct a category once and it sticks for that merchant in every upload after." },
              ].map((s, i) => (
                <div className="lp-surface lp-step" key={s.t}>
                  <div className="lp-step-num">{i + 1}</div>
                  <h3>{s.t}</h3>
                  <p>{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="lp-section" id="features">
          <div className="lp-wrap">
            <h2 className="lp-h2">Observations, not just totals.</h2>
            <p className="lp-sub">
              Knowing you spent $340 on dining is easy. Knowing when and why you overspend is the useful part.
            </p>
            <div className="lp-bento">
              <div className="lp-surface lp-tile span-4">
                <h3>Insights that notice timing</h3>
                <p>Clarity compares spending across pay cycles, weekdays and months, and keeps only the findings that stand out.</p>
                <div className="lp-tile-visual" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { t: 'You spend 34% more per day on weekends', c: C.amber },
                    { t: 'Dining is up 480% this month ($200 more)', c: C.red },
                    { t: 'Groceries are 12% under your usual month', c: C.green },
                    { t: 'A $214 dinner was 14× your usual Dining spend', c: C.purple },
                  ].map((x) => (
                    <span key={x.t} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 99, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: 13 }}>
                      <span style={{ width: 7, height: 7, borderRadius: 99, background: x.c }} />{x.t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lp-surface lp-tile span-2">
                <h3>Recurring charges</h3>
                <p>Subscriptions and bills are picked out automatically, with a monthly total.</p>
                <div className="lp-tile-visual">
                  {[['Netflix', '$15.49'], ['Spotify', '$11.99'], ['Gym', '$45.00']].map(([n, a]) => (
                    <div key={n} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 0', borderTop: '1px solid var(--border)' }}>
                      <span style={{ color: 'var(--text-mid)' }}>{n}</span>
                      <span style={{ fontFamily: FONT.display, fontWeight: 600 }}>{a}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lp-surface lp-tile span-3">
                <h3>Budgets per category</h3>
                <p>Set a monthly limit once. Bars fill as you spend and warn you before you go over.</p>
                <div className="lp-tile-visual" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {[
                    { c: 'Dining' as Category, p: 97 },
                    { c: 'Transport' as Category, p: 36 },
                    { c: 'Groceries' as Category, p: 58 },
                  ].map((b) => (
                    <div key={b.c}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                        <span>{b.c}</span>
                        <span style={{ fontFamily: FONT.display, fontWeight: 600, color: b.p > 90 ? C.amber : 'var(--text-mid)' }}>{b.p}%</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 99, background: 'var(--surface2)', overflow: 'hidden' }}>
                        <div style={{ width: `${b.p}%`, height: '100%', borderRadius: 99, background: b.p > 90 ? C.amber : CAT_META[b.c].color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lp-surface lp-tile span-3">
                <h3>Unusual transactions</h3>
                <p>Charges far outside a category's normal range are flagged, so a double charge or a surprise bill doesn't slip past.</p>
                <div className="lp-tile-visual">
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 70 }}>
                    {[18, 24, 15, 22, 19, 26, 17, 21, 64, 20, 23, 16].map((h, i) => (
                      <span key={i} style={{ flex: 1, height: h, borderRadius: 4, background: h > 50 ? C.red : 'var(--border-strong)' }} />
                    ))}
                  </div>
                </div>
              </div>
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
              <button type="button" className="btn btn-secondary" onClick={onDemo}>Try the demo first</button>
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
              <a href="#how">How it works</a>
              <a href="#features">Features</a>
              <a href="#privacy">Privacy</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <h4>Account</h4>
              <button type="button" className="lp-foot-link" onClick={onSignIn}>Sign in</button>
              <button type="button" className="lp-foot-link" onClick={onSignUp}>Create an account</button>
              <button type="button" className="lp-foot-link" onClick={onDemo}>Try the demo</button>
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
