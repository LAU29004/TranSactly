import {
  enablePush,
  disablePush,
  listen,
  registered,
} from '../src/services/push';
import { PermissionsAndroid, Platform } from 'react-native';

const mockStore = new Map<string, string>();
const mockPut = jest.fn(async () => ({}));
const mockApps: { name: string }[] = [];
const mockDelete = jest.fn(async () => {});
let mockTap: (m: any) => void;
const mockInitial = jest.fn(async () => null);
jest.mock('../src/services/api/client', () => ({
  apiClient: { put: mockPut },
}));
jest.mock('../src/services/auth/authStorage', () => ({
  sessionGeneration: () => 1,
}));
jest.mock('react-native-encrypted-storage', () => ({
  getItem: async (k: string) => mockStore.get(k),
  setItem: async (k: string, v: string) => mockStore.set(k, v),
  removeItem: async (k: string) => mockStore.delete(k),
}));
jest.mock('@react-native-firebase/app', () => ({ getApps: () => mockApps }));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  requestPermission: async () => 1,
  getToken: async () => 'synthetic',
  deleteToken: mockDelete,
  setAutoInitEnabled: async () => {},
  onNotificationOpenedApp: (_: unknown, cb: (m: any) => void) => {
    mockTap = cb;
    return () => {};
  },
  onTokenRefresh: () => () => {},
  onMessage: () => () => {},
  getInitialNotification: mockInitial,
}));

test('missing configuration does not create a registration', async () => {
  await expect(enablePush()).rejects.toThrow('Firebase setup missing');
  expect(mockPut).not.toHaveBeenCalled();
});

test('explicit push registration, safe taps and logout cleanup', async () => {
  mockApps.push({ name: '[DEFAULT]' });
  if (Platform.OS === 'android')
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  await enablePush();
  expect(await registered()).toEqual('synthetic');
  const open = jest.fn();
  const stop = listen(open, () => {});
  mockTap({ data: { eventId: 'https://example.invalid' } });
  expect(open).not.toHaveBeenCalled();
  mockTap({ data: { eventId: 'abcd1234-0000-4000-8000-000000000000' } });
  expect(open).toHaveBeenCalledTimes(1);
  stop?.();
  await disablePush();
  expect(mockDelete).toHaveBeenCalled();
  expect(await registered()).toBeFalsy();
  expect(mockPut).toHaveBeenCalledWith(
    '/api/v1/notifications/device',
    { token: 'synthetic', enabled: false },
    { timeout: 4000 },
  );
});
