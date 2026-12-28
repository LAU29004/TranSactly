import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { SpendingCategory, EarningData } from '../../utils/dashboardCalculations';
import { PermState } from '../../services/smsPermissions';
import SpendingBreakdownCard from './SpendingBreakdownCard';
import EarningVsSpendingCard from './EarningVsSpendingCard';
import { useTheme } from '../../context/ThemeContext';
import { Space, Font } from '../../theme';

// Props are unchanged from the original
interface ChartsSectionProps {
  spendingCategories: SpendingCategory[];
  earningData: EarningData[];
  hasTransactions: boolean;
  permState: PermState;
  transactionCount: number;
  homeData?: any;
}

const ChartsSection: React.FC<ChartsSectionProps> = ({
  spendingCategories,
  earningData,
  permState,
  transactionCount,
}) => {
  const { theme } = useTheme();

  const showRecentHeader = permState === 'granted' && transactionCount > 0;

  const s = useMemo(
    () =>
      StyleSheet.create({
        // Same header pattern as the Insights section
        header: {
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingHorizontal: Space.lg,
          marginTop: Space.xxl,
          marginBottom: Space.xs,
        },
        title: {
          ...Font.displayS,
          color: theme.textPrimary,
        },
        meta: {
          ...Font.caption,
          color: theme.textMuted,
        },
      }),
    [theme],
  );

  return (
    <>
      {/* Each card handles its own empty state, so both always render */}
      <SpendingBreakdownCard categories={spendingCategories} />
      <EarningVsSpendingCard data={earningData} />

      {showRecentHeader && (
        <View style={s.header}>
          <Text style={s.title}>Recent transactions</Text>
          <Text style={s.meta}>{transactionCount} shown</Text>
        </View>
      )}
    </>
  );
};

export default ChartsSection;