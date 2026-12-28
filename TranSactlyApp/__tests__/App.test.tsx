/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

// Keep navigation and the app tree real. Native I/O is unavailable under Jest.
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => null, setItem: async () => {},
}));
jest.mock('react-native-encrypted-storage', () => ({ getItem: async () => null }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-fs', () => ({}));
jest.mock('react-native-file-viewer', () => ({}));
jest.mock('react-native-share', () => ({}));
jest.mock('react-native-gifted-charts', () => ({}));
jest.mock('react-native-calendars', () => ({}));

test('renders correctly', async () => {
  jest.useFakeTimers();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    expect(tree.root.findByType(App)).toBeDefined();
  } finally {
    await ReactTestRenderer.act(async () => tree?.unmount());
    jest.clearAllTimers();
    jest.useRealTimers();
  }
}, 120000);
