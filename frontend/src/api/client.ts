import type { Transaction, Insight, CorrectionPayload } from '../types';

const BASE = 'http://localhost:8000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const api = {
  getTransactions: (): Promise<Transaction[]> =>
    request<Transaction[]>('/transactions'),

  uploadCSV: (file: File): Promise<Transaction[]> => {
    const form = new FormData();
    form.append('file', file);
    return request<Transaction[]>('/transactions/upload', { method: 'POST', body: form });
  },

  postCorrection: (payload: CorrectionPayload): Promise<void> =>
    request<void>('/corrections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getInsights: (): Promise<Insight[]> =>
    request<Insight[]>('/insights'),
};
