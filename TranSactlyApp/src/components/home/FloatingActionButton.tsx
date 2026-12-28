import React, { useMemo } from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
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
          gap: 6,
          backgroundColor: theme.gold,
          paddingVertical: Space.sm + 2,
          paddingHorizontal: Space.lg,
          borderRadius: Radius.full,
          shadowColor: theme.gold,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 6,
        },
        fabText: {
          fontSize: 12,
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
      <MaterialCommunityIcons
        name="sparkles"
        size={14}
        color={theme.textInverse}
      />
      <Text style={s.fabText}>ASK AI</Text>
    </TouchableOpacity>
  );
};

export default FloatingActionButton;
