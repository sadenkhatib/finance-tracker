import { supabase } from '../lib/supabase';
import { isDemo } from '../demo/demoMode';
import { demoApi } from '../demo/demoApi';
import type {
  Transaction,
  Insight,
  CorrectionPayload,
  CorrectionResult,
  NewTransaction,
  Budget,
  Category,
  AnalyticsData,
} from '../types';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown };
    if (typeof body.detail === 'string') return body.detail;
  } catch { /* not JSON */ }
  return `${res.status} ${res.statusText}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = { ...(await authHeaders()), ...(init.headers as Record<string, string> | undefined) };
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(await errorMessage(res));
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const live = {
  getTransactions: (): Promise<Transaction[]> =>
    request<Transaction[]>('/transactions'),

  uploadCSV: (file: File): Promise<Transaction[]> => {
    const form = new FormData();
    form.append('file', file);
    return request<Transaction[]>('/transactions/upload', { method: 'POST', body: form });
  },

  createTransaction: (tx: NewTransaction): Promise<Transaction> =>
    request<Transaction>('/transactions', json('POST', tx)),

  deleteTransaction: (id: string): Promise<void> =>
    request<void>(`/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  /** Deletes all of the user's transactions; with includeLearning, their corrections and budgets too. */
  clearData: (includeLearning: boolean): Promise<{ removed: number }> =>
    request<{ removed: number }>(`/transactions?include_learning=${includeLearning}`, { method: 'DELETE' }),

  postCorrection: (payload: CorrectionPayload): Promise<CorrectionResult> =>
    request<CorrectionResult>('/corrections', json('POST', payload)),

  getInsights: (): Promise<Insight[]> =>
    request<Insight[]>('/insights'),

  getAnalytics: (): Promise<AnalyticsData> =>
    request<AnalyticsData>('/analytics'),

  getBudgets: (): Promise<Budget[]> =>
    request<Budget[]>('/budgets'),

  putBudget: (category: Category, limit: number): Promise<Budget> =>
    request<Budget>(`/budgets/${encodeURIComponent(category)}`, json('PUT', { limit })),
};

/** Every call goes live, or to the in-memory demo data in demo mode. */
export const api: typeof live = {
  getTransactions: () => (isDemo() ? demoApi.getTransactions() : live.getTransactions()),
  uploadCSV: (file) => (isDemo() ? demoApi.uploadCSV() : live.uploadCSV(file)),
  createTransaction: (tx) => (isDemo() ? demoApi.createTransaction(tx) : live.createTransaction(tx)),
  deleteTransaction: (id) => (isDemo() ? demoApi.deleteTransaction(id) : live.deleteTransaction(id)),
  clearData: (includeLearning) => (isDemo() ? demoApi.clearData(includeLearning) : live.clearData(includeLearning)),
  postCorrection: (payload) => (isDemo() ? demoApi.postCorrection(payload) : live.postCorrection(payload)),
  getInsights: () => (isDemo() ? demoApi.getInsights() : live.getInsights()),
  getAnalytics: () => (isDemo() ? demoApi.getAnalytics() : live.getAnalytics()),
  getBudgets: () => (isDemo() ? demoApi.getBudgets() : live.getBudgets()),
  putBudget: (category, limit) => (isDemo() ? demoApi.putBudget(category, limit) : live.putBudget(category, limit)),
};
