import { TypeSize } from '../../theme/scale';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Space, Radius, Font, Shadow } from '../../theme';
import { useTheme } from '../../context/ThemeContext';

interface EmptyStateProps {
  message?: string;
  icon?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  message,
  icon = 'inbox-outline',
}) => {
  const { theme } = useTheme();

  // New-style props (message + icon)
  return (
    <View style={styles.container}>
      <MaterialCommunityIcons
        name={icon}
        size={32}
        color={theme.textMuted}
        style={{ marginBottom: Space.md }}
      />
      <Text style={[styles.desc, { color: theme.textSecondary }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Space.xxl,
    paddingHorizontal: Space.xl,
    gap: Space.lg,
  },
  iconBox: {
    width: 88,
    height: 88,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.sm,
  },
  iconInner: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Font.displayS,
    fontSize: TypeSize.heading,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    ...Font.bodyM,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 290,
  },
  btn: {
    height: 48,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xxl,
    marginTop: Space.sm,
    ...Shadow.gold,
  },
  btnText: {
    ...Font.labelM,
    fontSize: TypeSize.caption,
    letterSpacing: 1.2,
  },
});

export default EmptyState;
