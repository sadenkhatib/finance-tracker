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

export interface MonthlyDataPoint {
  month: string;
  income: number;
  expense: number;
}
