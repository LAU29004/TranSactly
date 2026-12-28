import React, { createContext, useContext, useState } from 'react';
import { Transaction } from '../types/Transaction';
import { getUser } from '../services/auth/userStorage';
import { useEffect } from 'react';
import { secureSet , secureGet } from '../services/secureStorage';

type ContextType = {
  owner: string;
  transactions: Transaction[];
  setTransactions: (data: Transaction[]) => void;
};

const TransactionContext = createContext<ContextType | null>(null);

export const TransactionProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [owner, setOwner] = useState('');
  useEffect(() => {
    let active = true;
    (async () => {
      const id = String((await getUser())?.id);
      if (!/^[1-9]\d*$/.test(id)) return;
      const cached = await secureGet('TRANSACTION_CACHE:' + id).catch(() => null);
      if (active) {
        if (Array.isArray(cached)) setTransactions(cached);
        setOwner(id);
      }
    })().catch(() => {});
    return () => { active = false; };
  }, []);

  if (!owner) return null;
  const update = (rows: Transaction[]) => {
    setTransactions(rows);
    secureSet('TRANSACTION_CACHE:' + owner, rows).catch(() => {});
  };

  return (
    <TransactionContext.Provider value={{ owner, transactions, setTransactions: update }}>
      {children}
    </TransactionContext.Provider>
  );
};

export const useTransactions = () => {
  const context = useContext(TransactionContext);
  if (!context) throw new Error('useTransactions must be used inside provider');
  return context;
};
