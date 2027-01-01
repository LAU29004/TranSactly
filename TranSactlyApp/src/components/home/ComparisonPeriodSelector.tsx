import { TypeSize } from '../../theme/scale';
import React, { useMemo } from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { ComparisonPeriod } from '../../utils/insights';
import { useTheme } from '../../context/ThemeContext';
import { Space, Radius, Font } from '../../theme';

interface ComparisonPeriodSelectorProps {
  selected: ComparisonPeriod;
  onSelect: (period: ComparisonPeriod) => void;
}

const PERIOD_LABELS: Record<ComparisonPeriod, string> = {
  month: 'This Month',
  sixMonths: '6 Months',
  year: 'This Year',
};

const ComparisonPeriodSelector: React.FC<ComparisonPeriodSelectorProps> = ({
  selected,
  onSelect,
}) => {
  const { theme } = useTheme();

  const s = useMemo(
    () =>
      StyleSheet.create({
        periodSelector: {
          flexDirection: 'row',
          gap: 4, backgroundColor:theme.bgGlass, borderRadius:32, padding:4,
          marginBottom: Space.lg,
          marginTop: Space.sm,
        },
        periodBtn: {
          flex: 1,
          paddingVertical: Space.sm,
          borderRadius: Radius.full, minHeight:40,
          backgroundColor: "transparent",
          borderWidth: 0,
          borderColor: theme.border,
          alignItems: 'center',
          justifyContent: 'center',
        },
        periodBtnActive: {
          backgroundColor: theme.textPrimary,
          borderColor: theme.gold,
        },
        periodBtnText: {
          ...Font.labelS,
          fontSize: TypeSize.caption,
          color: theme.textSecondary,
          fontWeight: '600',
        },
        periodBtnTextActive: {
          color: theme.bg,
          fontWeight: '700',
        },
      }),
    [theme],
  );

  return (
    <View style={s.periodSelector}>
      {(['month', 'sixMonths', 'year'] as ComparisonPeriod[]).map(period => (
        <TouchableOpacity
          key={period}
          style={[s.periodBtn, selected === period && s.periodBtnActive]}
          onPress={() => onSelect(period)}
          accessibilityLabel={`Filter by ${PERIOD_LABELS[period]}`}
          accessibilityRole="radio"
          accessibilityState={{ selected: selected === period }}
        >
          <Text
            style={[
              s.periodBtnText,
              selected === period && s.periodBtnTextActive,
            ]}
          >
            {PERIOD_LABELS[period]}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export default ComparisonPeriodSelector;
