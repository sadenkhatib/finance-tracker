import { useMemo, useState } from 'react';
import { C } from '../../tokens';
import { hasIncome, latestMonth, mainCurrency, monthKey, monthLabel } from '../../utils';
import { RANGES, monthKeys } from '../../stats';
import type { Range } from '../../stats';
import { pageTitle, pageSub } from '../../textStyles';
import { Card } from '../shared';
import { Overview } from './Overview';
import { SpendingTab } from './SpendingTab';
import { CashflowTab } from './CashflowTab';
import type { AnalyticsData, Transaction } from '../../types';

type Tab = 'overview' | 'spending' | 'cashflow';

const TABS: { id: Tab; label: string; sub: (month: string) => string }[] = [
  { id: 'overview', label: 'Overview', sub: (m) => `How ${m} is going` },
  { id: 'spending', label: 'Spending', sub: () => 'Where your money goes, month by month' },
  { id: 'cashflow', label: 'Cashflow', sub: () => 'What comes in, what goes out, and what you keep' },
];

const TAB_KEY = 'clarity_stats_tab';
const RANGE_KEY = 'clarity_stats_range';

function saved<T extends string>(key: string, options: readonly T[], fallback: T): T {
  const v = localStorage.getItem(key);
  return options.includes(v as T) ? (v as T) : fallback;
}

interface Props {
  transactions: Transaction[];
  analytics: AnalyticsData | null;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

export function Statistics({ transactions: all, analytics, onUpload, uploading }: Props) {
  const [tab, setTab] = useState<Tab>(() => saved(TAB_KEY, TABS.map((t) => t.id), 'overview'));
  const [range, setRange] = useState<Range>(() => saved(RANGE_KEY, RANGES.map((r) => r.id), '6m'));

  const currency = mainCurrency(all);
  const transactions = useMemo(
    () => all.filter((t) => (t.currency ?? 'USD') === currency),
    [all, currency],
  );
  const anchor = latestMonth(transactions);

  // Months in the chosen window, never earlier than the first month of data,
  // so averages aren't diluted by months before the export starts.
  const keys = useMemo(() => {
    const first = transactions.reduce((min, t) => (monthKey(t.date) < min ? monthKey(t.date) : min), anchor);
    const months = RANGES.find((r) => r.id === range)?.months ?? null;
    return monthKeys(anchor, months, first).filter((k) => k >= first);
  }, [transactions, anchor, range]);

  const pick = (t: Tab) => { setTab(t); localStorage.setItem(TAB_KEY, t); };
  const pickRange = (r: Range) => { setRange(r); localStorage.setItem(RANGE_KEY, r); };
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 1320 }} className="fade-up">
      <div>
        <div style={pageTitle}>Statistics</div>
        <div style={pageSub}>{current.sub(monthLabel(anchor))}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div className="seg" role="tablist" aria-label="Statistics views">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`seg-btn${tab === t.id ? ' is-active' : ''}`}
              onClick={() => pick(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'overview' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: C.textLight }}>
              {keys.length} {keys.length === 1 ? 'month' : 'months'} of data
            </span>
            <div className="seg seg-sm" role="group" aria-label="Time range">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={range === r.id}
                  className={`seg-btn${range === r.id ? ' is-active' : ''}`}
                  onClick={() => pickRange(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div role="tabpanel" aria-label={current.label}>
        {transactions.length === 0 ? (
          <Card>
            <div style={{ textAlign: 'center', padding: '48px 0', fontSize: 14, color: C.textMid }}>
              Upload a CSV to see your statistics.
            </div>
          </Card>
        ) : tab === 'overview' ? (
          <Overview transactions={all} analytics={analytics} />
        ) : tab === 'spending' ? (
          <SpendingTab transactions={transactions} keys={keys} currency={currency} />
        ) : (
          <CashflowTab
            monthly={analytics?.monthly ?? null}
            keys={keys}
            currency={currency}
            hasIncome={hasIncome(transactions)}
            onUpload={onUpload}
            uploading={uploading}
          />
        )}
      </div>
    </div>
  );
}
