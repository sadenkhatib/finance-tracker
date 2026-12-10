import type {
  AnalyticsData,
  Budget,
  Category,
  CorrectionPayload,
  CorrectionResult,
  Insight,
  NewTransaction,
  Transaction,
} from '../types';
import { inSpendingCategory, isIncome, isPersonPayment, isSpending, monthKey, spendValue } from '../utils';

/** In-memory stand-in for the API while in demo mode. The dataset is built by
 *  scripts/build_demo_data.py with the real categoriser and analytics, and is
 *  loaded lazily so it isn't in the main bundle. Edits last until a reload. */

interface DemoData {
  transactions: Transaction[];
  analytics: AnalyticsData;
  insights: Insight[];
  budgets: Budget[];
}

let store: Promise<DemoData> | null = null;

function data(): Promise<DemoData> {
  store ??= import('./demo.json').then((m) => {
    const d = m.default as unknown as DemoData;
    return {
      transactions: d.transactions.map((t) => ({ ...t })),
      analytics: d.analytics,
      insights: d.insights,
      budgets: d.budgets.map((b) => ({ ...b })),
    };
  });
  return store;
}

let nextId = 1;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (key: string) => MONTH_NAMES[Number(key.slice(5, 7)) - 1];
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly totals with the backend's rules (analytics.py), from the current demo transactions. */
function monthlyTotals(txs: Transaction[]): AnalyticsData['monthly'] {
  const byMonth = new Map<string, { spending: number; income: number; sent: number; received: number }>();
  for (const t of txs) {
    const m = monthKey(t.date);
    const row = byMonth.get(m) ?? { spending: 0, income: 0, sent: 0, received: 0 };
    if (inSpendingCategory(t)) row.spending += spendValue(t);
    else if (isIncome(t)) row.income += t.amount;
    else if (isPersonPayment(t)) {
      if (t.amount < 0) row.sent -= t.amount;
      else row.received += t.amount;
    }
    byMonth.set(m, row);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, r]) => ({
      month,
      spending: round2(Math.max(0, r.spending)),
      income: round2(r.income),
      sent: round2(r.sent),
      received: round2(r.received),
    }));
}

/** Analytics redone from the edited transactions where that's simple arithmetic; the pattern
 *  findings (payday, weekends) keep the values the real pipeline computed for the sample. */
function liveAnalytics(d: DemoData): AnalyticsData {
  const txs = d.transactions;
  const monthly = monthlyTotals(txs);
  const byId = new Map(txs.map((t) => [t.id, t]));
  const anomalies = d.analytics.anomalies.filter((a) => {
    const t = byId.get(a.transaction_id);
    return t !== undefined && isSpending(t) && t.category === a.category;
  });
  const recurring = d.analytics.recurring.filter((r) =>
    txs.some((t) => t.merchant === r.merchant && t.category === r.category && isSpending(t)),
  );
  const p = d.analytics.projection;
  const spent = monthly.find((m) => m.month === p?.month)?.spending ?? 0;
  const projection = p && { ...p, spent_so_far: spent, projected: round2((spent * p.days_in_month) / p.days_elapsed) };
  return { ...d.analytics, monthly, anomalies, recurring, projection };
}

/** Insights kept in step with edits: unusual-charge chips go when that charge does, and the
 *  category-share and month-on-month chips are recalculated. */
function liveInsights(d: DemoData): Insight[] {
  const a = liveAnalytics(d);
  const ref = a.reference_month;
  const kept = new Set(a.anomalies.map((x) => x.category));
  const out: Insight[] = [];
  for (const ins of d.insights) {
    const unusual = ins.text.match(/× your usual (\w+) spend$/);
    if (unusual) {
      if (kept.has(unusual[1] as Category)) out.push(ins);
      continue;
    }
    if (/^\d+% of your spending goes to /.test(ins.text) && ref) {
      const totals = new Map<string, number>();
      let all = 0;
      for (const t of d.transactions) {
        if (!inSpendingCategory(t) || monthKey(t.date) > ref) continue;
        totals.set(t.category, (totals.get(t.category) ?? 0) + spendValue(t));
        all += spendValue(t);
      }
      const top = [...totals.entries()].sort((x, y) => y[1] - x[1])[0];
      if (top && all > 0) out.push({ ...ins, text: `${Math.round((top[1] / all) * 100)}% of your spending goes to ${top[0]}` });
      continue;
    }
    if (/^Spending was (up|down) \d+% in /.test(ins.text) && ref) {
      const i = a.monthly.findIndex((m) => m.month === ref);
      const cur = a.monthly[i];
      const prev = a.monthly[i - 1];
      if (cur && prev && prev.spending > 0) {
        const change = Math.round(((cur.spending - prev.spending) / prev.spending) * 100);
        if (change !== 0) {
          out.push({
            ...ins,
            type: change < 0 ? 'positive' : 'negative',
            text: `Spending was ${change < 0 ? 'down' : 'up'} ${Math.abs(change)}% in ${monthName(cur.month)} vs ${monthName(prev.month)}`,
          });
        }
      }
      continue;
    }
    out.push(ins);
  }
  return out;
}

export const demoApi = {
  getTransactions: async (): Promise<Transaction[]> => [...(await data()).transactions],

  uploadCSV: async (): Promise<Transaction[]> => {
    throw new Error('Uploads are off in the demo. Create an account to upload your own CSV.');
  },

  createTransaction: async (tx: NewTransaction): Promise<Transaction> => {
    const d = await data();
    const created: Transaction = {
      ...tx,
      id: `demo-new-${nextId++}`,
      corrected: false,
      merchant: tx.merchant || tx.description,
      currency: 'USD',
    };
    d.transactions.unshift(created);
    return created;
  },

  deleteTransaction: async (id: string): Promise<void> => {
    const d = await data();
    d.transactions = d.transactions.filter((t) => t.id !== id);
  },

  clearData: async (includeLearning: boolean): Promise<{ removed: number }> => {
    const d = await data();
    const removed = d.transactions.length;
    d.transactions = [];
    if (includeLearning) d.budgets = [];
    return { removed };
  },

  postCorrection: async ({ transaction_id, category }: CorrectionPayload): Promise<CorrectionResult> => {
    const d = await data();
    const target = d.transactions.find((t) => t.id === transaction_id);
    const ids: string[] = [];
    for (const t of d.transactions) {
      if (t.id === transaction_id || (target && t.merchant === target.merchant)) {
        t.category = category;
        t.corrected = true;
        ids.push(t.id);
      }
    }
    return { category, updated_ids: ids };
  },

  getInsights: async (): Promise<Insight[]> => liveInsights(await data()),

  getAnalytics: async (): Promise<AnalyticsData> => liveAnalytics(await data()),

  getBudgets: async (): Promise<Budget[]> => (await data()).budgets.map((b) => ({ ...b })),

  putBudget: async (category: Category, limit: number): Promise<Budget> => {
    const d = await data();
    const existing = d.budgets.find((b) => b.category === category);
    if (existing) existing.limit = limit;
    else d.budgets.push({ category, limit });
    return { category, limit };
  },
};
