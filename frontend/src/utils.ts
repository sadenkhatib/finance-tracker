import type { Category, Transaction, MonthlyDataPoint } from './types';

/* Same rules as the backend (analytics.py): transfers and fees ("Other") aren't spending,
   and only money tagged Income counts as income, so refunds don't inflate it. */
const NON_SPENDING: ReadonlySet<Category> = new Set<Category>(['Income', 'Other']);
export const isSpending = (t: Transaction): boolean => t.amount < 0 && !NON_SPENDING.has(t.category);
export const isIncome = (t: Transaction): boolean => t.amount > 0 && t.category === 'Income';
/** Person-to-person app payments, same rule as the backend's PERSON_PAYMENT. */
const PERSON_PAYMENT = /\b(?:zelle|venmo|cash\s*app)\b/i;
export const isPersonPayment = (t: Transaction): boolean =>
  t.category === 'Other' && PERSON_PAYMENT.test(t.description);
/** Whether any paycheck or other income is in the data. Card-only uploads have none. */
export const hasIncome = (transactions: Transaction[]): boolean => transactions.some(isIncome);
/** In a category that counts as spending, whichever way the money went. */
export const inSpendingCategory = (t: Transaction): boolean => !NON_SPENDING.has(t.category);
/** What a transaction adds to spending totals: purchases add, refunds take away
 *  (same as the backend's `_spending(net_refunds=True)`). Totals are floored at zero. */
export const spendValue = (t: Transaction): number => (inSpendingCategory(t) ? -t.amount : 0);
/** Spending per category, refunds netted off, categories with nothing left dropped. */
export function spendByCategory(transactions: Transaction[]): Record<string, number> {
  const byCat: Record<string, number> = {};
  for (const t of transactions) {
    if (inSpendingCategory(t)) byCat[t.category] = (byCat[t.category] ?? 0) + spendValue(t);
  }
  for (const k of Object.keys(byCat)) if (byCat[k] <= 0) delete byCat[k];
  return byCat;
}

export const fmt = (n: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);

/** Parse "YYYY-MM-DD" as a local date. `new Date("2024-01-02")` is UTC midnight,
 *  which shows as Jan 1 anywhere west of London. */
function localDate(d: string): Date {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

/** Short axis labels: $1.2K, £800, €12K. */
export const fmtCompact = (n: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const fmtDate = (d: string) =>
  localDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** "YYYY-MM" */
export const monthKey = (d: string) => d.slice(0, 7);

const thisMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

/** The month the app reports on: the latest month in the data, so an old
 *  export still shows real numbers. Falls back to the current month. */
export function latestMonth(transactions: Transaction[]): string {
  let latest = '';
  for (const t of transactions) if (t.date > latest) latest = t.date;
  return latest ? monthKey(latest) : thisMonth();
}

export const isInMonth = (d: string, month: string) => monthKey(d) === month;

export const monthLabel = (month: string) =>
  localDate(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** Most common currency in the data; amounts are shown in this. */
export function mainCurrency(transactions: Transaction[]): string {
  const counts: Record<string, number> = {};
  let best = 'USD';
  for (const t of transactions) {
    const c = t.currency ?? 'USD';
    counts[c] = (counts[c] ?? 0) + 1;
    if (counts[c] > (counts[best] ?? 0)) best = c;
  }
  return best;
}

/** Income and spending for the 7 months ending at `anchor` ("YYYY-MM"). */
export function groupByMonth(transactions: Transaction[], anchor: string): MonthlyDataPoint[] {
  const [ay, am] = anchor.split('-').map(Number);
  const monthMap: Record<string, { income: number; expense: number; label: string }> = {};

  for (let i = 6; i >= 0; i--) {
    const d = new Date(ay, am - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    monthMap[key] = { income: 0, expense: 0, label };
  }

  transactions.forEach((tx) => {
    const entry = monthMap[monthKey(tx.date)];
    if (!entry) return;
    if (isIncome(tx)) entry.income += tx.amount;
    else if (inSpendingCategory(tx)) entry.expense += spendValue(tx);
  });

  return Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { income, expense, label }]) => ({ month: label, income, expense: Math.max(0, expense) }));
}
