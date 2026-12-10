import type { Category, MonthTotal, Transaction } from './types';
import { inSpendingCategory, monthKey, spendValue } from './utils';

/** Time windows offered on the Statistics tabs. */
export type Range = '3m' | '6m' | '1y' | 'all';
export const RANGES: { id: Range; label: string; months: number | null }[] = [
  { id: '3m', label: '3M', months: 3 },
  { id: '6m', label: '6M', months: 6 },
  { id: '1y', label: '1Y', months: 12 },
  { id: 'all', label: 'All', months: null },
];

/** Same rule as backend/analytics.py `_NON_SPENDING`: income and
 *  transfers/fees ("Other") don't count as spending. */
export { isIncome, isSpending } from './utils';

/** "YYYY-MM" keys ending at `anchor`. `months` null = from `first` onwards. */
export function monthKeys(anchor: string, months: number | null, first: string): string[] {
  const [ay, am] = anchor.split('-').map(Number);
  const keys: string[] = [];
  for (let i = 0; ; i++) {
    const d = new Date(ay, am - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (months !== null ? i >= months : key < first) break;
    keys.unshift(key);
    if (i > 240) break; // 20-year safety stop
  }
  return keys;
}

export const shortMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
};

export interface CategoryMonthRow {
  key: string;
  label: string;
  total: number;
  byCat: Partial<Record<Category, number>>;
}

/** Spending per category for each month in `keys` (months with none are zero). */
export function spendingByMonth(transactions: Transaction[], keys: string[]): CategoryMonthRow[] {
  const rows = new Map<string, CategoryMonthRow>(
    keys.map((k) => [k, { key: k, label: shortMonth(k), total: 0, byCat: {} }]),
  );
  for (const t of transactions) {
    if (!inSpendingCategory(t)) continue;
    const row = rows.get(monthKey(t.date));
    if (!row) continue;
    row.byCat[t.category] = (row.byCat[t.category] ?? 0) + spendValue(t);
  }
  // Refunds are netted off; a category can't go below zero in a month.
  for (const row of rows.values()) {
    for (const [cat, v] of Object.entries(row.byCat) as [Category, number][]) {
      if (v <= 0) delete row.byCat[cat];
    }
    row.total = Object.values(row.byCat).reduce((a, b) => a + (b ?? 0), 0);
  }
  return [...rows.values()];
}

export interface CategoryTotal {
  category: Category;
  total: number;
  monthlyAvg: number;
  share: number;
}

/** Category totals across the rows, largest first. */
export function categoryTotals(rows: CategoryMonthRow[]): CategoryTotal[] {
  const sums = new Map<Category, number>();
  for (const r of rows) {
    for (const [cat, v] of Object.entries(r.byCat) as [Category, number][]) {
      sums.set(cat, (sums.get(cat) ?? 0) + v);
    }
  }
  const grand = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums.entries()]
    .map(([category, total]) => ({
      category,
      total,
      monthlyAvg: rows.length ? total / rows.length : 0,
      share: grand ? total / grand : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface CashflowRow {
  key: string;
  label: string;
  /** Income plus money received from people. */
  moneyIn: number;
  /** Spending plus money sent to people. */
  moneyOut: number;
  net: number;
}

export interface CashflowSummary {
  rows: CashflowRow[];
  moneyIn: number;
  moneyOut: number;
  income: number;
  received: number;
  spending: number;
  sent: number;
  net: number;
  /** Share of money in that was kept, or null with nothing coming in. */
  savingsRate: number | null;
  avgIn: number;
  avgOut: number;
  /** Months of average money out the period's surplus would cover. */
  monthsCovered: number | null;
  positiveMonths: number;
}

/** Built from the backend's monthly totals, so it matches the Overview tab.
 *  Payments to and from people count here (they're real money out and in),
 *  but not in spending or income elsewhere. Card payments and transfers
 *  between your own accounts never count. */
export function cashflow(monthly: MonthTotal[], keys: string[]): CashflowSummary {
  const byKey = new Map(monthly.map((m) => [m.month, m]));
  const sum = (f: (m: MonthTotal) => number) =>
    keys.reduce((s, k) => { const m = byKey.get(k); return s + (m ? f(m) : 0); }, 0);
  const rows = keys.map((key) => {
    const m = byKey.get(key);
    const moneyIn = (m?.income ?? 0) + (m?.received ?? 0);
    const moneyOut = (m?.spending ?? 0) + (m?.sent ?? 0);
    return { key, label: shortMonth(key), moneyIn, moneyOut, net: moneyIn - moneyOut };
  });
  const moneyIn = rows.reduce((s, r) => s + r.moneyIn, 0);
  const moneyOut = rows.reduce((s, r) => s + r.moneyOut, 0);
  const net = moneyIn - moneyOut;
  const n = rows.length || 1;
  const avgOut = moneyOut / n;
  return {
    rows,
    moneyIn,
    moneyOut,
    income: sum((m) => m.income),
    received: sum((m) => m.received ?? 0),
    spending: sum((m) => m.spending),
    sent: sum((m) => m.sent ?? 0),
    net,
    savingsRate: moneyIn > 0 ? net / moneyIn : null,
    avgIn: moneyIn / n,
    avgOut,
    monthsCovered: avgOut > 0 && net > 0 ? net / avgOut : null,
    positiveMonths: rows.filter((r) => r.net > 0).length,
  };
}
