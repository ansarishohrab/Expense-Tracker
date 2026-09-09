export interface ExpenseItem {
  id: string;
  ownerId?: string;
  title: string;
  amount: number;
  category: string;
  date: string; // ISO or YYYY-MM-DD
  paymentMethod?: string;
  notes?: string;
  rawFields?: Record<string, any>;
  createdAt?: any;
}

export type ExpenseCategory =
  | 'Food & Dining'
  | 'Groceries'
  | 'Shopping'
  | 'Bills & Utilities'
  | 'Travel & Transport'
  | 'Entertainment'
  | 'Healthcare'
  | 'Education'
  | 'Investments'
  | 'Personal Care'
  | 'Office & Work'
  | 'Others';

export interface SortConfig {
  key: 'date' | 'amount' | 'title' | 'category';
  direction: 'asc' | 'desc';
}

export interface FilterConfig {
  search: string;
  category: string;
  paymentMethod: string;
  dateRange: 'all' | 'today' | 'this_week' | 'this_month' | 'this_year';
}

export interface FirebaseConnectionStatus {
  connected: boolean;
  loading: boolean;
  error: string | null;
  projectId: string;
  collectionName: string;
  databaseId?: string;
}
