import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsData, Transaction } from '../types';

/** Recurring payments, anomalies and the month projection. Re-fetched whenever
 *  the transaction list changes (upload, delete, correction). */
export function useAnalytics(transactions: Transaction[]): AnalyticsData | null {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (transactions.length === 0) {
      setData(null);
      return;
    }
    let active = true;
    api.getAnalytics()
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [transactions]);

  return data;
}
