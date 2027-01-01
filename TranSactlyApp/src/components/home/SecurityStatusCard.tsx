import React, { useRef, useEffect } from 'react';
import { View, Text, Animated } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import styles from '../../styles/home/SecurityStatusCard.styles';

const SecurityStatusCard: React.FC = () => {
  const { theme } = useTheme();
  const pulseAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const pulse = Animated.loop(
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
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const items = [

  {
    label: 'Inbox access',
    value: 'Off',
  },

  {
    label: 'Assistant',
    value: 'Available',
  },

  {
    label: 'Database',
    value: 'Connected',
  },

  {
    label: 'Sync status',
    value: 'Account',
  },
];


  return (
    <View style={[styles.securityCard, { backgroundColor: theme.bgGlass, borderColor: theme.border }]}>
      <View style={styles.securityHeader}>
        <View style={styles.securityTitleRow}>
          <Animated.View
            style={[styles.securityGreenDot, { opacity: pulseAnim }]}
          />
          <Text style={[styles.securityTitle, { color: theme.gold }]}>Account status</Text>
        </View>
        <View style={[styles.securityActivePill, { backgroundColor: theme.creditBg, borderColor: theme.borderGreen }]}>
          <Text style={[styles.securityActiveText, { color: theme.credit }]}>ALL CLEAR</Text>
        </View>
      </View>
      <View style={styles.securityGrid}>
        {items.map(item => (
          <View key={item.label} style={[styles.securityItem, {backgroundColor:theme.bgElevated,borderColor:theme.border}]}>
            <View style={{flex: 1}}>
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