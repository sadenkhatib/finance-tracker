import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { hasIncome } from '../utils';
import type { Transaction, Category, NewTransaction } from '../types';

export interface UseTransactionsReturn {
  transactions: Transaction[];
  loading: boolean;
  uploading: boolean;
  error: string | null;
  uploadError: string | null;
  actionError: string | null;
  /** Result of the latest upload, shown until dismissed. */
  lastUpload: UploadSummary | null;
  dismissUpload: () => void;
  refresh: () => Promise<void>;
  uploadCSV: (file: File) => Promise<void>;
  correctCategory: (id: string, category: Category) => Promise<void>;
  addTransaction: (tx: NewTransaction) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  clearAll: (includeLearning: boolean) => Promise<number>;
}

export interface UploadSummary {
  added: number;
  /** How many of the added transactions ended up in Other. */
  other: number;
  /** No income anywhere in the data yet, e.g. a credit card export on its own. */
  noIncome: boolean;
}

const message = (e: unknown, fallback: string): string =>
  e instanceof Error ? e.message : fallback;

/** Loads and mutates the signed-in user's transactions. Pass null when signed out. */
export function useTransactions(userId: string | null): UseTransactionsReturn {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastUpload, setLastUpload] = useState<UploadSummary | null>(null);
  // Stable so the toast's auto-close timer isn't restarted on every render.
  const dismissUpload = useCallback(() => setLastUpload(null), []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setTransactions(await api.getTransactions());
    } catch (e) {
      setError(message(e, 'Failed to load transactions'));
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      void refresh();
    } else {
      setTransactions([]);
      setLoading(false);
    }
  }, [userId, refresh]);

  const uploadCSV = async (file: File): Promise<void> => {
    setUploading(true);
    setUploadError(null);
    setLastUpload(null);
    try {
      const added = await api.uploadCSV(file);
      setTransactions((prev) => [...added, ...prev]);
      setLastUpload({
        added: added.length,
        other: added.filter((t) => t.category === 'Other').length,
        noIncome: !hasIncome(added) && !hasIncome(transactions),
      });
    } catch (e) {
      setUploadError(message(e, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const correctCategory = async (id: string, category: Category): Promise<void> => {
    const { updated_ids } = await api.postCorrection({ transaction_id: id, category });
    const changed = new Set(updated_ids);
    setTransactions((prev) =>
      prev.map((tx) => (changed.has(tx.id) ? { ...tx, category, corrected: true } : tx))
    );
  };

  const addTransaction = async (tx: NewTransaction): Promise<void> => {
    setActionError(null);
    try {
      const created = await api.createTransaction(tx);
      setTransactions((prev) => [created, ...prev]);
    } catch (e) {
      setActionError(message(e, 'Could not save the transaction'));
    }
  };

  const removeTransaction = async (id: string): Promise<void> => {
    setActionError(null);
    try {
      await api.deleteTransaction(id);
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    } catch (e) {
      setActionError(message(e, 'Could not delete the transaction'));
    }
  };

  /** Empties the account. Errors are left to the caller, which shows them next to the button. */
  const clearAll = async (includeLearning: boolean): Promise<number> => {
    const { removed } = await api.clearData(includeLearning);
    setTransactions([]);
    return removed;
  };

  return {
    transactions,
    loading,
    uploading,
    error,
    uploadError,
    actionError,
    lastUpload,
    dismissUpload,
    refresh,
    uploadCSV,
    correctCategory,
    addTransaction,
    removeTransaction,
    clearAll,
  };
}
