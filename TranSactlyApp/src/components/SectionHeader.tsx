import { TypeSize } from '../theme/scale';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors, Font, Space } from '../theme';

interface Props {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
}

const SectionHeader: React.FC<Props> = ({
  title,
  subtitle,
  action,
  onAction,
}) => {
  const { theme: Colors } = useTheme();
  const styles = React.useMemo(() => createStyles(Colors), [Colors]);
  return (
    <View style={styles.row}>
      <View>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.7}>
          <Text style={styles.action}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      marginBottom: Space.md,
    },
    title: {
      ...Font.displayM,
      color: Colors.textPrimary,
      fontSize: TypeSize.heading,
    },
    subtitle: {
      ...Font.labelS,
      color: Colors.textMuted,
      marginTop: 4,
    },
    action: {
      ...Font.labelS,
      color: Colors.gold,
      letterSpacing: 0.8,
    },
  });

export default SectionHeader;
