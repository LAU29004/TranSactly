import React from 'react';
import { Animated, TouchableOpacity } from 'react-native';
import Renderer, { act } from 'react-test-renderer';
import HomeHeader from '../src/components/home/HomeHeader';

jest.mock('../src/services/auth/userStorage', () => ({
  getUser: async () => null,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));

test('Home shortcuts and summary privacy', async () => {
  const onReports = jest.fn(),
    onChat = jest.fn(),
    onExportExcel = jest.fn(),
    onProfile = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      <HomeHeader
        {...{ onReports, onChat, onExportExcel, onProfile }}
        heroFade={new Animated.Value(1)}
        heroSlide={new Animated.Value(0)}
        dashboardStats={{
          income: 4000,
          spending: 1234,
          savings: 2766,
          savingsRate: 69.15,
          transactionCount: 3,
        }}
      />,
    );
  });
  const press = (label: string) =>
    act(() => {
      tree.root
        .findAllByType(TouchableOpacity)
        .find(b => b.props.accessibilityLabel === label)!
        .props.onPress();
    });
  for (const label of ['Reports', 'Ask AI', 'Export', 'Open profile'])
    await press(label);
  for (const fn of [onReports, onChat, onExportExcel, onProfile])
    expect(fn).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(tree.toJSON())).toContain('1,234');
  await press('Hide summary amounts');
  expect(JSON.stringify(tree.toJSON())).not.toContain('1,234');
  await press('Show summary amounts');
  expect(JSON.stringify(tree.toJSON())).toContain('1,234');
  await act(async () => tree.unmount());
});
