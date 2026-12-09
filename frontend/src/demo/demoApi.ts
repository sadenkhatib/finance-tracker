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

  getInsights: async (): Promise<Insight[]> => (await data()).insights,

  getAnalytics: async (): Promise<AnalyticsData> => (await data()).analytics,

  getBudgets: async (): Promise<Budget[]> => (await data()).budgets.map((b) => ({ ...b })),

  putBudget: async (category: Category, limit: number): Promise<Budget> => {
    const d = await data();
    const existing = d.budgets.find((b) => b.category === category);
    if (existing) existing.limit = limit;
    else d.budgets.push({ category, limit });
    return { category, limit };
  },
};
