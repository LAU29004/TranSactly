import { TypeSize } from '../theme/scale';
import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors, Radius, Space, Font } from '../theme';

interface Props {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'emerald';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

const Button: React.FC<Props> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}) => {
  const { theme: Colors } = useTheme();
  const styles = React.useMemo(() => createStyles(Colors), [Colors]);
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.82}
      style={[
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'outline' && styles.outline,
        variant === 'ghost' && styles.ghost,
        variant === 'emerald' && styles.emerald,
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === 'primary' || variant === 'emerald'
              ? Colors.textInverse
              : Colors.gold
          }
          size="small"
        />
      ) : (
        <Text
          style={[
            styles.text,
            variant === 'primary' && styles.textPrimary,
            variant === 'outline' && styles.textOutline,
            variant === 'ghost' && styles.textGhost,
            variant === 'emerald' && styles.textEmerald,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
    base: {
      paddingVertical: Space.md,
      paddingHorizontal: Space.xl,
      borderRadius: Radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    },
    primary: {
      backgroundColor: Colors.gold,
    },
    outline: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: Colors.border,
    },
    ghost: {
      backgroundColor: 'transparent',
    },
    emerald: {
      backgroundColor: Colors.credit,
    },
    disabled: {
      opacity: 0.45,
    },
    text: {
      fontSize: TypeSize.body,
      fontWeight: '600',
      letterSpacing: 0.2,
    },
    textPrimary: {
      color: Colors.textInverse,
    },
    textOutline: {
      color: Colors.textPrimary,
    },
    textGhost: {
      color: Colors.textSecondary,
    },
    textEmerald: {
      color: Colors.textInverse,
    },
  });

export default Button;
