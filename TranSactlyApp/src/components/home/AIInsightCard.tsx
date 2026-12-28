import React, { useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Dimensions,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { ComparisonPeriod } from '../../utils/insights';
import SMSSourceBadge from './SMSSourceBadge';
import { useTheme } from '../../context/ThemeContext';
import { Space, Radius, Font, Shadow } from '../../theme';

const { width: SCREEN_W } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_W * 0.75;

// ── Types ──────────────────────────────────────────────────────────────────────
interface AIInsightCardProps {
  icon: string;
  text: string;
  change: string;
  changePercent: number;
  period: ComparisonPeriod;
  category?: string;
  type: 'warn' | 'alert' | 'info';
}

const PERIOD_LABEL: Record<ComparisonPeriod, string> = {
  month: 'This Month',
  sixMonths: '6 Months',
  year: 'This Year',
};

// ── Component ──────────────────────────────────────────────────────────────────
const AIInsightCard: React.FC<AIInsightCardProps> = ({
  icon,
  text,
  change,
  changePercent,
  period,
  category,
  type,
}) => {
  const { theme } = useTheme();

  // Dynamic palette mapping per insight type based on active theme
  const typePalette = useMemo(() => {
    return {
      warn: {
        accent: theme.gold,
        accentBg: theme.goldMuted,
        border: theme.goldBorder,
        stripBg: theme.goldMuted,
        label: 'WARNING',
      },
      alert: {
        accent: theme.debit,
        accentBg: theme.debitBg,
        border: theme.dangerMuted,
        stripBg: theme.debitBg,
        label: 'ALERT',
      },
      info: {
        accent: theme.info,
        accentBg: theme.infoMuted,
        border: theme.infoMuted,
        stripBg: theme.infoMuted,
        label: 'INSIGHT',
      },
    };
  }, [theme]);

  const p = typePalette[type] || typePalette.info;
  const isPositive = changePercent > 0;
  const changeColor = isPositive ? theme.debit : theme.credit; // ↑ spending = bad, ↓ = good
  const changeIcon = isPositive ? 'trending-up' : 'trending-down';

  // Press-scale animation
  const scale = useRef(new Animated.Value(1)).current;
  const onPressIn = () =>
    Animated.spring(scale, { toValue: 0.975, useNativeDriver: true, friction: 8 }).start();
  const onPressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 8 }).start();

  return (
    <TouchableOpacity activeOpacity={1} onPressIn={onPressIn} onPressOut={onPressOut}>
      <Animated.View
        style={[
          s.card,
          {
            backgroundColor: theme.bgCard,
            borderColor: theme.border,
            transform: [{ scale }],
          },
        ]}
      >
        {/* ── Top accent strip ── */}
        <View style={[s.topStrip, { backgroundColor: p.stripBg }]}>
          <View style={[s.stripPulse, { backgroundColor: p.accent }]} />
        </View>

        <View style={s.inner}>
          {/* ── Header row ── */}
          <View style={s.headerRow}>
            {/* Icon box */}
            <View style={[s.iconBox, { backgroundColor: p.accentBg, borderColor: p.border }]}>
              <MaterialCommunityIcons name={icon} size={18} color={p.accent} />
            </View>

            <View style={s.headerMeta}>
              {/* Type chip */}
              <View style={[s.typeChip, { backgroundColor: p.accentBg, borderColor: p.border }]}>
                <View style={[s.typeChipDot, { backgroundColor: p.accent }]} />
                <Text style={[s.typeChipText, { color: p.accent }]}>{p.label}</Text>
              </View>

              {/* Change badge */}
              <View
                style={[
                  s.changeBadge,
                  {
                    backgroundColor: isPositive ? theme.debitBg : theme.creditBg,
                    borderColor: isPositive ? theme.dangerMuted : theme.borderGreen,
                  },
                ]}
              >
                <MaterialCommunityIcons name={changeIcon} size={11} color={changeColor} />
                <Text style={[s.changeText, { color: changeColor }]}>
                  {Math.abs(changePercent)}%
                </Text>
              </View>
            </View>
          </View>

          {/* ── Body text ── */}
          <Text style={[s.body, { color: theme.textPrimary }]}>{text}</Text>

          {/* ── Category tag ── */}
          {category ? (
            <View style={s.categoryRow}>
              <MaterialCommunityIcons name="tag-outline" size={11} color={p.accent} />
              <Text style={[s.categoryText, { color: p.accent }]}>{category}</Text>
            </View>
          ) : null}

          {/* ── Divider ── */}
          <View style={[s.divider, { backgroundColor: theme.borderLight }]} />

          {/* ── Meta row ── */}
          <View style={s.metaRow}>
            <View style={s.metaLeft}>
              <MaterialCommunityIcons name="clock-outline" size={11} color={theme.textMuted} />
              <Text style={[s.metaPeriod, { color: theme.textMuted }]}>
                vs {PERIOD_LABEL[period]}
              </Text>
            </View>
            <Text style={[s.metaChange, { color: p.accent }]}>{change}</Text>
          </View>

          {/* ── SMS source badge ── */}
          <View style={s.badgeRow}>
            <SMSSourceBadge />
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

export default AIInsightCard;

// ── Styles ─────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...Shadow.sm,
  },
  topStrip: {
    height: 3,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  stripPulse: {
    width: 36,
    height: 3,
    borderRadius: 2,
  },
  inner: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    marginBottom: Space.xs,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: Radius.xs,
    borderWidth: 1,
  },
  typeChipDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  typeChipText: {
    ...Font.labelS,
    fontSize: 9,
    letterSpacing: 1.1,
  },
  changeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: Radius.xs,
    borderWidth: 1,
  },
  changeText: {
    ...Font.numS,
    fontSize: 11,
    fontWeight: '700',
  },
  body: {
    ...Font.bodyS,
    lineHeight: 20,
    paddingTop: Space.sm,
    paddingBottom: Space.xs,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingBottom: Space.sm,
    marginTop: 2,
  },
  categoryText: {
    ...Font.labelS,
    fontSize: 10.5,
    letterSpacing: 0.4,
    textTransform: 'none',
  },
  divider: {
    height: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Space.sm,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaPeriod: {
    ...Font.bodyS,
    fontSize: 11,
  },
  metaChange: {
    ...Font.labelS,
    fontSize: 11,
    fontWeight: '700',
  },
  badgeRow: {
    paddingBottom: Space.md,
  },
});
