import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Logo } from '../Logo';
import { ThemeToggle } from '../ThemeToggle';
import './landing.css';

const REPO_URL = 'https://github.com/sadenkhatib/finance-tracker';
const UPDATED = '10 December 2026';
const CONTACT_EMAIL = 'clarity.finapp@gmail.com';

const Contact = () => (
  <>
    email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or{' '}
    <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">open an issue on GitHub</a>
  </>
);

export type LegalDoc = 'privacy' | 'terms';

interface Section {
  title: string;
  body: ReactNode;
}

const PRIVACY: Section[] = [
  {
    title: 'What Clarity stores',
    body: (
      <>
        <p>
          Your sign-in details: your email address, and your name and profile picture if you sign in with Google.
          Passwords are handled by our sign-in provider and are never visible to Clarity.
        </p>
        <p>
          The transactions in the CSV files you upload (date, description, amount and category), the category
          corrections you make, your budgets, and whether AI categorisation is on. The CSV file itself isn't kept
          once it has been read.
        </p>
      </>
    ),
  },
  {
    title: 'Who can see it',
    body: (
      <p>
        Your data is stored in a database run by Supabase and is locked to your account: other accounts can't read
        it. Clarity doesn't sell your data, show ads or use tracking or analytics tools.
      </p>
    ),
  },
  {
    title: 'AI categorisation',
    body: (
      <>
        <p>
          When Clarity can't place a merchant using your bank's labels or its own rules, it can ask Google's Gemini.
          Gemini receives only the cleaned merchant name, such as "Northside Coffee". Never amounts, dates, account
          details or your name. Clarity uses Gemini's free tier, and Google may use what it receives to improve its
          products.
        </p>
        <p>
          Merchant names and the categories Gemini gives them are saved to a list shared by all accounts, so the same
          merchant isn't looked up twice. That list isn't linked to you or your transactions.
        </p>
        <p>You can switch AI categorisation off at any time in Settings, under Privacy.</p>
      </>
    ),
  },
  {
    title: 'Cookies and local storage',
    body: (
      <p>
        Clarity stores your sign-in session, your theme and the screen you were last on in your browser so the app
        works between visits. There are no advertising or tracking cookies.
      </p>
    ),
  },
  {
    title: 'Deleting your data',
    body: (
      <p>
        Settings → Your data → Start over deletes all your transactions, and optionally your corrections and budgets,
        straight away. To delete your account as well, email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address you signed up with, and it will be
        removed along with everything linked to it.
      </p>
    ),
  },
  {
    title: 'Changes and contact',
    body: (
      <p>
        If this policy changes, the date at the top will change with it. Questions or requests:{' '}
        <Contact />.
      </p>
    ),
  },
];

const TERMS: Section[] = [
  {
    title: 'Using Clarity',
    body: (
      <p>
        Clarity is a free tool for seeing where your money goes, using CSV exports from your bank. You need an account
        to use it with your own data, and you're responsible for keeping your sign-in secure. Only upload files that
        belong to you.
      </p>
    ),
  },
  {
    title: 'Not financial advice',
    body: (
      <p>
        Categories, totals, insights and projections are worked out automatically and can be wrong. They're there to
        help you understand your spending, not to tell you what to do with your money. Check anything important
        against your bank statements.
      </p>
    ),
  },
  {
    title: 'Provided as is',
    body: (
      <p>
        Clarity is a personal project offered free of charge, as is, without guarantees that it will be available,
        accurate or free of errors. To the extent the law allows, Clarity isn't liable for losses that come from
        using it.
      </p>
    ),
  },
  {
    title: 'Fair use',
    body: (
      <p>
        Don't try to access other people's data, disrupt the service or use it for anything unlawful. Accounts that do
        may be removed.
      </p>
    ),
  },
  {
    title: 'Your data',
    body: (
      <p>
        Your data stays yours. How it's stored and used is explained in the{' '}
        <a href="/privacy">privacy policy</a>, and you can delete it at any time.
      </p>
    ),
  },
  {
    title: 'Changes and contact',
    body: (
      <p>
        These terms may change as Clarity does; the date at the top shows the latest version. Questions:{' '}
        <Contact />.
      </p>
    ),
  },
];

const DOCS: Record<LegalDoc, { title: string; intro: string; sections: Section[] }> = {
  privacy: {
    title: 'Privacy policy',
    intro: 'What Clarity keeps about you, who can see it, and how to delete it.',
    sections: PRIVACY,
  },
  terms: {
    title: 'Terms of service',
    intro: 'The ground rules for using Clarity, in plain language.',
    sections: TERMS,
  },
};

/** Public /privacy and /terms pages: readable without an account. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { title, intro, sections } = DOCS[doc];
  const other: LegalDoc = doc === 'privacy' ? 'terms' : 'privacy';

  useEffect(() => {
    document.title = `${title} · Clarity`;
  }, [title]);

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-inner">
          <a href="/" aria-label="Clarity home" className="legal-home">
            <Logo size={28} fontSize={20} />
          </a>
          <div className="lp-nav-actions">
            <ThemeToggle />
            <a href="/" className="lp-link-btn">Back to Clarity</a>
          </div>
        </div>
      </header>

      <main className="legal">
        <h1 className="legal-title">{title}</h1>
        <p className="legal-intro">{intro}</p>
        <p className="legal-updated">Last updated {UPDATED}</p>

        {sections.map((s) => (
          <section key={s.title} className="legal-section">
            <h2>{s.title}</h2>
            {s.body}
          </section>
        ))}

        <p className="legal-other">
          See also the <a href={`/${other}`}>{DOCS[other].title.toLowerCase()}</a>.
        </p>
      </main>
    </div>
  );
}
