import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Font } from '../theme';

type Item = { message: string; label?: string; action?: () => void };

// Only explicit taps commit a destructive action. Leaving the tab cancels it.
export function useNotice() {
  const [item, setItem] = useState<Item>();
  const focused = useIsFocused();
  const opacity = useRef(new Animated.Value(0)).current;
  const show = useCallback(
    (message: string, label?: string, action?: () => void) => {
      Keyboard.dismiss();
      setItem({ message, label, action });
    },
    [],
  );
  useEffect(() => {
    if (!item) return;
    if (!focused) {
      setItem(undefined);
      return;
    }
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 170,
      useNativeDriver: true,
    }).start();
    AccessibilityInfo.announceForAccessibility(
      [item.message, item.label].filter(Boolean).join('. '),
    );
    const timeout = setTimeout(
      () => setItem(undefined),
      item.action ? 10000 : 4000,
    );
    return () => clearTimeout(timeout);
  }, [item, focused, opacity]);
  const notice =
    item && focused ? (
      <Animated.View style={[s.toast, { opacity }]}>
        <Text style={[Font.bodyM, s.text]}>{item.message}</Text>
        {item.action && (
          <Pressable
            accessibilityRole="button"
            style={s.button}
            onPress={() => {
              setItem(undefined);
              item.action?.();
            }}
          >
            <Text style={[Font.labelL, s.action]}>{item.label}</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          style={s.button}
          onPress={() => setItem(undefined)}
        >
          <Text style={[Font.labelM, s.dismiss]}>
            {item.action ? 'Cancel' : 'Close'}
          </Text>
        </Pressable>
      </Animated.View>
    ) : null;
  return { show, notice };
}

const s = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    zIndex: 20,
    elevation: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: '#13263D',
    borderWidth: 1,
    borderColor: '#43556A',
  },
  text: { flexGrow: 1, flexBasis: 136, color: '#FFFFFF' },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  action: { color: '#FFDA91' },
  dismiss: { color: '#DFE8F3' },
});
