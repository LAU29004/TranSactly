import { Transaction } from '../types/Transaction';

export const mockTransactions: Transaction[] = [
  {
    id: '1',
    amount: 1299.0,
    merchant: 'Apple Store Fifth Ave',
    category: 'Electronics',
    intent: 'shopping',
    type: 'debit',
    date: '2023-10-24',
  },
  {
    id: '2',
    amount: 412.54,
    merchant: 'The NoMad Restaurant',
    category: 'Dining',
    intent: 'food',
    type: 'debit',
    date: '2023-10-22',
  },
  {
    id: '3',
    amount: 3450.0,
    merchant: 'Dividends & Stocks',
    category: 'Investments',
    intent: 'salary',
    type: 'credit',
    date: '2023-10-20',
  },
];
