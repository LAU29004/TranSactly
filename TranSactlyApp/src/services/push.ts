import { PermissionsAndroid, Platform } from 'react-native';
import Storage from 'react-native-encrypted-storage';
import { sessionGeneration } from './auth/authStorage';

const KEY = 'centfluence.push.registration';
export const endpoint = '/api/v1/notifications';
export const registered = () => Storage.getItem(KEY);

function sdk() {
  const { getApps } =
    require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
  if (!getApps().some(a => a.name === '[DEFAULT]')) return;
  return require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
}

async function bind(token: string, generation: number) {
  if (generation !== sessionGeneration()) return;
  const { apiClient } =
    require('./api/client') as typeof import('./api/client');
  const old = await registered();
  if (generation !== sessionGeneration()) return;
  await apiClient.put(endpoint + '/device', { token, enabled: true });
  if (generation !== sessionGeneration()) return;
  await Storage.setItem(KEY, token);
  if (old && old !== token)
    await apiClient.put(endpoint + '/device', { token: old, enabled: false });
}

export async function enablePush(ask = true) {
  const generation = sessionGeneration();
  const api = sdk();
  if (!api) throw new Error('Firebase setup missing');
  const m = api.getMessaging();
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (
      !(await PermissionsAndroid.check(permission)) &&
      (!ask || (await PermissionsAndroid.request(permission)) !== 'granted')
    )
      throw new Error('Permission denied');
  } else if (Platform.OS === 'ios') {
    const status = ask
      ? await api.requestPermission(m)
      : await api.hasPermission(m);
    if (status <= 0) throw new Error('Permission denied');
  }
  if (generation !== sessionGeneration()) return;
  await api.setAutoInitEnabled(m, true);
  await bind(await api.getToken(m), generation);
}

export async function disablePush() {
  const token = await registered();
  if (!token) return;
  const { apiClient } =
    require('./api/client') as typeof import('./api/client');
  try {
    await apiClient.put(
      endpoint + '/device',
      { token, enabled: false },
      { timeout: 4000 },
    );
  } finally {
    await Storage.removeItem(KEY);
    const api = sdk();
    if (api) {
      const m = api.getMessaging();
      await api.setAutoInitEnabled(m, false);
      await api.deleteToken(m);
    }
  }
}

export function listen(open: (id: string) => void, refresh: () => void) {
  const api = sdk();
  if (!api) return;
  const m = api.getMessaging();
  const generation = sessionGeneration();
  let active = true;
  function tapped(msg: { data?: Record<string, unknown> } | null) {
    const id = msg?.data?.eventId;
    if (
      active &&
      generation === sessionGeneration() &&
      typeof id === 'string' &&
      /^[a-f0-9-]{36}$/.test(id)
    )
      open(id);
  }
  const unsubscribe = api.onNotificationOpenedApp(m, tapped);
  const foreground = api.onMessage(m, async () => refresh());
  const rotation = api.onTokenRefresh(m, async token => {
    if (active && (await registered()))
      await bind(token, generation).catch(() => {});
  });
  void api
    .getInitialNotification(m)
    .then(tapped)
    .catch(() => {});
  void registered()
    .then(t => {
      if (t && active) return enablePush(false);
    })
    .catch(() => {});
  return () => {
    active = false;
    unsubscribe();
    foreground();
    rotation();
  };
}
