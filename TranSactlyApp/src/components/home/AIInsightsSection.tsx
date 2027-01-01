import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Space, Font } from '../../theme';
import {
  type InsightObject,
  type ComparisonPeriod,
} from '../../utils/insights';
import ComparisonPeriodSelector from './ComparisonPeriodSelector';

interface AIInsightsSectionProps {
  insights: InsightObject[];
  period: ComparisonPeriod;
  onPeriodChange: (period: ComparisonPeriod) => void;
}

const AIInsightsSection: React.FC<AIInsightsSectionProps> = ({
  insights,
  period,
  onPeriodChange,
}) => {
  const { theme } = useTheme();

  return (
    <View style={s.wrap}>
      <ComparisonPeriodSelector selected={period} onSelect={onPeriodChange} />
      <Text style={[Font.displayM, { color: theme.textPrimary }]}>
        Insights
      </Text>
      {!insights.length && (
        <Text style={[Font.bodyM, { color: theme.textSecondary }]}>
          No insights for this period yet.
        </Text>
      )}
      <View style={s.tiles}>
        {insights.map((entry, index) => {
          const summary = index < 3;
          const amount = summary
            ? entry.text.slice(entry.text.indexOf(' ') + 1)
            : entry.change;
          return (
            <View
              key={entry.text}
              style={[
                s.tile,
                {
                  backgroundColor: theme.bgGlass,
                  borderColor: theme.cardBorderHighlight,
                },
              ]}
            >
              <Text style={[Font.caption, { color: theme.textSecondary }]}>
                {summary ? entry.text.split(' ')[0] : entry.text}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  Font.numM,
                  {
                    color:
                      entry.type === 'alert' ? theme.debit : theme.textPrimary,
                  },
                ]}
              >
                {amount}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};
const s = StyleSheet.create({
  wrap: { marginHorizontal: Space.lg, gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    justifyContent: 'space-between',
  },
});
export default AIInsightsSection;
