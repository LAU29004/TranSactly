import { TypeSize } from '../../theme/scale';
import React, { useMemo } from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Space, Radius } from '../../theme';

interface FloatingActionButtonProps {
  onPress: () => void;
}

const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  onPress,
}) => {
  const { theme } = useTheme();

  const s = useMemo(
    () =>
      StyleSheet.create({
        fab: {
          position: 'absolute',
          bottom: 24,
          right: 20,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: theme.gold,
          minHeight: 48,
          paddingVertical: Space.sm,
          paddingHorizontal: Space.lg,
          borderRadius: Radius.full,
          shadowColor: theme.gold,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 6,
        },
        fabText: {
          fontSize: TypeSize.caption,
          fontWeight: '700',
          letterSpacing: 0.8,
          color: theme.textInverse,
        },
      }),
    [theme],
  );

  return (
    <TouchableOpacity
      style={s.fab}
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityLabel="Open AI chat assistant"
      accessibilityRole="button"
    >
      <Text style={s.fabText}>Ask assistant</Text>
    </TouchableOpacity>
  );
};

export default FloatingActionButton;
