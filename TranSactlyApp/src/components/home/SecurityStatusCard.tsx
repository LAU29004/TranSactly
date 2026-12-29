import React, { useRef, useEffect } from 'react';
import { View, Text, Animated } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Colors, Space, Radius } from '../../theme';
import { useTheme } from '../../context/ThemeContext';
import styles from '../../styles/home/SecurityStatusCard.styles';

const SecurityStatusCard: React.FC = () => {
  const { theme } = useTheme();
  const pulseAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.6,
          duration: 1200,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  const items = [

  {
    icon: 'message-text-outline',
    label: 'INBOX ACCESS',
    value: 'Off',
  },

  {
    icon: 'brain',
    label: 'AI ENGINE',
    value: 'Running',
  },

  {
    icon: 'database-outline',
    label: 'DATABASE',
    value: 'Connected',
  },

  {
    icon: 'sync',
    label: 'SYNC STATUS',
    value: 'Account',
  },
];


  return (
    <View style={[styles.securityCard, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
      <View style={styles.securityHeader}>
        <View style={styles.securityTitleRow}>
          <Animated.View
            style={[styles.securityGreenDot, { opacity: pulseAnim }]}
          />
          <Text style={[styles.securityTitle, { color: theme.gold }]}>SECURITY STATUS</Text>
        </View>
        <View style={[styles.securityActivePill, { backgroundColor: theme.creditBg, borderColor: theme.borderGreen }]}>
          <Text style={[styles.securityActiveText, { color: theme.credit }]}>ALL CLEAR</Text>
        </View>
      </View>
      <View style={styles.securityGrid}>
        {items.map(item => (
          <View key={item.label} style={[styles.securityItem, {backgroundColor:theme.bgElevated,borderColor:theme.border}]}>
            <MaterialCommunityIcons
              name={item.icon}
              size={18}
              color={theme.gold}
            />
            <View>
              <Text style={[styles.securityItemLabel, { color: theme.textMuted }]}>{item.label}</Text>
              <Text style={[styles.securityItemValue, { color: theme.textPrimary }]}>{item.value}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

export default SecurityStatusCard;