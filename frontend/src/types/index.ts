export type Category =
  | 'Groceries'
  | 'Dining'
  | 'Transport'
  | 'Entertainment'
  | 'Subscriptions'
  | 'Shopping'
  | 'Health'
  | 'Travel'
  | 'Utilities'
  | 'Giving'
  | 'Income'
  | 'Other';

export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: Category;
  corrected: boolean;
  merchant: string;
  currency?: string;
}

export interface Insight {
  id: string;
  text: string;
  type: 'positive' | 'negative' | 'neutral';
}

export interface CorrectionPayload {
  transaction_id: string;
  category: Category;
}

export interface CorrectionResult {
  category: Category;
  updated_ids: string[];
}

export type NewTransaction = Omit<Transaction, 'id' | 'corrected' | 'currency'>;

export interface Budget {
  category: Category;
  limit: number;
}

export interface MonthlyDataPoint {
  month: string;
  income: number;
  expense: number;
}

export type Cadence = 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringPayment {
  merchant: string;
  category: Category;
  cadence: Cadence;
  amount: number;
  annual_cost: number;
  occurrences: number;
  last_date: string;
  next_date: string;
}

export interface Anomaly {
  transaction_id: string;
  category: Category;
  amount: number;
  typical: number;
  times_typical: number;
}

export interface MonthTotal {
  month: string;
  spending: number;
  income: number;
  /** Paid to people (Zelle, Venmo...): not spending, but money out. */
  sent: number;
  /** Received from people: not income, but money in. */
  received: number;
}

export interface Projection {
  month: string;
  spent_so_far: number;
  projected: number;
  days_elapsed: number;
  days_in_month: number;
}

export interface PaydayEffect {
  paydays: number;
  daily_after: number;
  daily_rest: number;
  ratio: number;
}

export interface AnalyticsData {
  currency: string;
  reference_month: string | null;
  recurring: RecurringPayment[];
  anomalies: Anomaly[];
  monthly: MonthTotal[];
  projection: Projection | null;
  payday: PaydayEffect | null;
}
