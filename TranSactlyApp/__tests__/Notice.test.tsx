import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { useNotice } from '../src/components/Notice';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockFocused,
}));

test('a confirmation needs an explicit tap in the current tab', () => {
  jest.useFakeTimers();
  const remove = jest.fn();
  let open!: () => void;
  function Screen() {
    const { show, notice } = useNotice();
    open = () => show('Remove this entry?', 'Delete', remove);
    return notice;
  }
  let tree!: Renderer.ReactTestRenderer;
  act(() => { tree = Renderer.create(<Screen />); });
  const buttons = () => tree.root.findAll(
    node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function',
    { deep: false },
  );
  try {
    act(open);
    act(() => { buttons()[1].props.onPress(); });
    expect(buttons()).toHaveLength(0);
    act(open);
    act(() => { jest.advanceTimersByTime(10001); });
    expect(buttons()).toHaveLength(0);
    act(open);
    mockFocused = false;
    act(() => { tree.update(<Screen />); });
    mockFocused = true;
    act(() => { tree.update(<Screen />); });
    expect(buttons()).toHaveLength(0);
    expect(remove).not.toHaveBeenCalled();
    act(open);
    act(() => { buttons()[0].props.onPress(); });
    expect(remove).toHaveBeenCalledTimes(1);
  } finally {
    act(() => { tree.unmount(); });
    jest.useRealTimers();
  }
});
