import React, { useMemo } from 'react';
import {
  View,
  ScrollView,
  Text,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Space, Font } from '../../theme';
import {
  type InsightObject,
  type ComparisonPeriod,
} from '../../utils/insights';
import ComparisonPeriodSelector from './ComparisonPeriodSelector';
import AIInsightCard from './AIInsightCard';

const CARD_SPACING = Space.sm;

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
  // Reads the live window size, so rotation and split-screen stay correct.
  // Keep this in step with the width AIInsightCard uses.
  const { width } = useWindowDimensions();
  const cardWidth = width * 0.75;

  const s = useMemo(
    () =>
      StyleSheet.create({
        header: {
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingHorizontal: Space.lg,
          marginTop: Space.xxl,
          marginBottom: Space.md,
        },
        title: {
          ...Font.displayS,
          color: theme.textPrimary,
        },
        meta: {
          ...Font.caption,
          color: theme.textMuted,
        },
        scroll: {
          paddingHorizontal: Space.lg,
          gap: CARD_SPACING,
        },
        empty: {
          ...Font.bodyS,
          color: theme.textMuted,
          paddingHorizontal: Space.lg,
        },
      }),
    [theme],
  );

  const count = insights.length;

  return (
    <>
      {/* The period applies to the whole screen, so it sits first */}
      <ComparisonPeriodSelector selected={period} onSelect={onPeriodChange} />

      <View style={s.header}>
        <Text style={s.title}>Insights</Text>
        {count > 0 && (
          <Text style={s.meta}>{count === 1 ? '1 insight' : `${count} insights`}</Text>
        )}
      </View>

      {count === 0 ? (
        <Text style={s.empty}>
          Insights appear here once your transactions have loaded.
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + CARD_SPACING}
          snapToAlignment="start"
          decelerationRate="fast"
          contentContainerStyle={s.scroll}
          accessibilityLabel="Financial insights"
        >
          {insights.map((ins, i) => (
            <AIInsightCard
              key={`${ins.category}-${i}`}
              icon={ins.icon}
              text={ins.text}
              change={ins.change}
              changePercent={ins.changePercent}
              period={period}
              category={ins.category}
              type={ins.type}
            />
          ))}
        </ScrollView>
      )}
    </>
  );
};

export default AIInsightsSection;