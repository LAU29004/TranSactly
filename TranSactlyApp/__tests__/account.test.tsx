import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { TransactionProvider, useTransactions } from '../src/context/TransactionContext';
import { saveUser } from '../src/services/auth/userStorage';
import { saveToken, getToken, sessionGeneration } from '../src/services/auth/authStorage';
import { logout } from '../src/services/auth/logout';

const mockItems = new Map<string,string>();
jest.mock('../src/services/auth/googleAuth', () => ({signOut: async () => {}}));
jest.mock('react-native-encrypted-storage', () => ({
  getItem: async (key:string) => mockItems.get(key) ?? null,
  setItem: async (key:string, value:string) => mockItems.set(key,value),
  removeItem: async (key:string) => mockItems.delete(key),
}));

test('logout invalidates pending imports and remount isolates cached transactions', async () => {
  mockItems.set('TRANSACTION_CACHE', '[{"id":"legacy"}]');
  mockItems.set('TRANSACTION_CACHE:1', '[{"id":"private"}]');
  let rows: string[] = [];
  function Probe() {
    rows = useTransactions().transactions.map(t => String(t.id));
    return null;
  }
  let root!: Renderer.ReactTestRenderer;
  async function mount(id:number) {
    await saveUser({id});
    await saveToken('synthetic');
    await act(async () => {
      root = Renderer.create(<TransactionProvider><Probe /></TransactionProvider>);
    });
  }
  await mount(1);
  expect(rows).toEqual(['private']);
  const epoch = sessionGeneration();
  await logout();
  expect(sessionGeneration()).not.toBe(epoch);
  expect(await getToken()).toBeNull();
  await act(async () => root.unmount());
  await mount(2);
  expect(rows).toEqual([]);
  expect(mockItems.get('TRANSACTION_CACHE')).toContain('legacy');
  expect(mockItems.get('TRANSACTION_CACHE:1')).toContain('private');
  await act(async () => root.unmount());
});
