import React from 'react';
import { View, Text } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../../context/ThemeContext';
import styles from '../../styles/home/SMSSourceBadge.styles';

const SMSSourceBadge: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.smsBadge,
        { backgroundColor: theme.bgElevated, borderColor: theme.border },
      ]}
    >
      <MaterialCommunityIcons
        name="message-text-outline"
        size={10}
        color={theme.textMuted}
      />
      <Text style={[styles.smsBadgeText, { color: theme.textSecondary }]}>
        Account activity
      </Text>
    </View>
  );
};

export default SMSSourceBadge;
