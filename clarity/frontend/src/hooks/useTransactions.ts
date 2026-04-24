import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import type { Transaction, Category } from '../types';

export interface UseTransactionsReturn {
  transactions: Transaction[];
  loading: boolean;
  uploading: boolean;
  error: string | null;
  uploadError: string | null;
  refresh: () => Promise<void>;
  uploadCSV: (file: File) => Promise<void>;
  correctCategory: (id: string, category: Category) => Promise<void>;
  addTransaction: (tx: Omit<Transaction, 'id' | 'corrected'>) => void;
  removeTransaction: (id: string) => void;
}

export function useTransactions(): UseTransactionsReturn {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTransactions();
      setTransactions(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load transactions');
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const uploadCSV = async (file: File): Promise<void> => {
    setUploading(true);
    setUploadError(null);
    try {
      const newTxs = await api.uploadCSV(file);
      setTransactions((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        return [...newTxs.filter((t) => !existingIds.has(t.id)), ...prev];
      });
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const correctCategory = async (id: string, category: Category): Promise<void> => {
    await api.postCorrection({ transaction_id: id, category });
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === id ? { ...tx, category, corrected: true } : tx))
    );
  };

  const addTransaction = (tx: Omit<Transaction, 'id' | 'corrected'>): void => {
    setTransactions((prev) => [
      { ...tx, id: crypto.randomUUID(), corrected: false },
      ...prev,
    ]);
  };

  const removeTransaction = (id: string): void => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  return {
    transactions,
    loading,
    uploading,
    error,
    uploadError,
    refresh,
    uploadCSV,
    correctCategory,
    addTransaction,
    removeTransaction,
  };
}
