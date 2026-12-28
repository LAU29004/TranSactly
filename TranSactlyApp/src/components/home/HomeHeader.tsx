import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  TouchableOpacity,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { getUser } from '../../services/auth/userStorage';
import { DashboardStats } from '../../utils/dashboardCalculations';
import SMSSourceBadge from './SMSSourceBadge';
import { useTheme } from '../../context/ThemeContext';
import { Space, Radius, Font, Shadow } from '../../theme';

const clamp = (v: number, min = 0, max = 100): number =>
  Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0));

/** ₹1.2L, ₹45K, ₹2.3Cr for tight spaces */
const formatCompactINR = (value: number): string => {
  const n = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const trim = (x: number) => x.toFixed(1).replace(/\.0$/, '');
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
};

const SAVINGS_TARGET = 30;

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatFullDate(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

interface HomeHeaderProps {
  dashboardStats: DashboardStats;
  homeData?: any;
  heroFade: Animated.Value;
  heroSlide: Animated.Value;
  onExportExcel: () => void;
  /** e.g. "in the last month" */
  periodLabel?: string;
}

const HomeHeader: React.FC<HomeHeaderProps> = ({
  dashboardStats,
  homeData,
  heroFade,
  heroSlide,
  onExportExcel,
  periodLabel = 'in the last month',
}) => {
  const [user, setUser] = useState<any>(null);
  const { theme, isDark, toggleTheme } = useTheme();

  useEffect(() => {
    let alive = true;
    getUser().then(data => alive && setUser(data));
    return () => {
      alive = false;
    };
  }, []);

  const income = homeData?.totalIncome ?? dashboardStats.income ?? 0;
  const spending = homeData?.totalExpenses ?? dashboardStats.spending ?? 0;
  const savings = homeData?.totalSavings ?? dashboardStats.savings ?? 0;

  const [intPart, decPart] = Number(spending).toFixed(2).split('.');
  const intFormatted = Number(intPart).toLocaleString('en-IN');

  const savingsRate = income > 0 ? (savings / income) * 100 : 0;
  const hasIncome = income > 0;
  const healthy = savingsRate >= SAVINGS_TARGET;

  const spentPct = hasIncome ? clamp((spending / income) * 100) : 0;
  const savedPct = hasIncome ? clamp((savings / income) * 100) : 0;

  const healthText = !hasIncome
    ? 'No income recorded yet'
    : savings < 0
    ? 'Spending is above income'
    : healthy
    ? `Saving ${savingsRate.toFixed(0)}% of income`
    : `Saving ${savingsRate.toFixed(0)}%, below your ${SAVINGS_TARGET}% goal`;

  const healthDot = !hasIncome
    ? theme.heroTextMuted
    : savings < 0
    ? theme.heroAlert
    : healthy
    ? theme.heroSaved
    : theme.heroWarn;

  const initial = (user?.name?.charAt(0) || 'U').toUpperCase();
  const firstName = user?.name?.split(' ')[0];

  return (
    <>
      {/* Top bar */}
      <View style={s.topBar}>
        <View style={s.topLeft}>
          <View style={[s.avatar, { backgroundColor: theme.accentMuted }]}>
            {user?.photo ? (
              <Image source={{ uri: user.photo }} style={s.avatarImg} />
            ) : (
              <Text style={[s.avatarInitial, { color: theme.accent }]}>
                {initial}
              </Text>
            )}
          </View>

          <View style={s.greetingCol}>
            <Text style={[s.date, { color: theme.textMuted }]}>
              {formatFullDate()}
            </Text>
            <Text
              style={[s.greeting, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {getGreeting()}
              {firstName ? `, ${firstName}` : ''}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            s.iconButton,
            { backgroundColor: theme.bgCard, borderColor: theme.border },
          ]}
          onPress={toggleTheme}
          activeOpacity={0.7}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isDark ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          <MaterialCommunityIcons
            name={isDark ? 'weather-sunny' : 'weather-night'}
            size={18}
            color={theme.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Hero: the one bold element on the screen */}
      <Animated.View
        style={[
          s.hero,
          { backgroundColor: theme.heroBg },
          isDark ? Shadow.gold : Shadow.soft,
          { opacity: heroFade, transform: [{ translateY: heroSlide }] },
        ]}
      >
        <Text style={[s.heroLabel, { color: theme.heroTextMuted }]}>
          Spent {periodLabel}
        </Text>

        <View style={s.amountRow}>
          <Text style={[s.currency, { color: theme.heroTextMuted }]}>₹</Text>
          <Text style={[s.amountInt, { color: theme.heroText }]}>
            {intFormatted}
          </Text>
          <Text style={[s.amountDec, { color: theme.heroTextMuted }]}>
            .{decPart}
          </Text>
        </View>

        <View style={[s.healthPill, { backgroundColor: theme.heroPill }]}>
          <View style={[s.healthDot, { backgroundColor: healthDot }]} />
          <Text style={[s.healthText, { color: theme.heroText }]}>
            {healthText}
          </Text>
        </View>

        {hasIncome && (
          <View style={s.barBlock}>
            <View style={[s.track, { backgroundColor: theme.heroTrack }]}>
              <View
                style={[
                  s.segment,
                  { width: `${spentPct}%`, backgroundColor: theme.heroText },
                ]}
              />
              {savedPct > 0 && (
                <View
                  style={[
                    s.segment,
                    {
                      width: `${savedPct}%`,
                      marginLeft: 2,
                      backgroundColor: theme.heroSaved,
                    },
                  ]}
                />
              )}
            </View>

            <View style={s.barLegend}>
              <View>
                <Text style={[s.legendLabel, { color: theme.heroTextMuted }]}>
                  Income
                </Text>
                <Text style={[s.legendValue, { color: theme.heroText }]}>
                  {formatCompactINR(income)}
                </Text>
              </View>
              <View style={s.legendRight}>
                <Text style={[s.legendLabel, { color: theme.heroTextMuted }]}>
                  Saved
                </Text>
                <Text style={[s.legendValue, { color: theme.heroSaved }]}>
                  {formatCompactINR(savings)}
                </Text>
              </View>
            </View>
          </View>
        )}
      </Animated.View>

      {/* Source + export live on the page, not inside the hero */}
      <View style={s.metaRow}>
        <SMSSourceBadge />
        <TouchableOpacity
          style={[
            s.exportButton,
            { backgroundColor: theme.accentMuted, borderColor: theme.accentBorder },
          ]}
          onPress={onExportExcel}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Export transactions to Excel"
        >
          <MaterialCommunityIcons
            name="file-excel-outline"
            size={16}
            color={theme.accent}
          />
          <Text style={[s.exportText, { color: theme.accent }]}>Export</Text>
        </TouchableOpacity>
      </View>
    </>
  );
};

export default HomeHeader;

const s = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingTop: Space.lg,
    paddingBottom: Space.lg,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: Space.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { fontSize: 17, fontWeight: '700' },
  greetingCol: { flex: 1, gap: 2 },
  date: { ...Font.caption },
  greeting: { ...Font.displayM },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Space.md,
  },

  hero: {
    marginHorizontal: Space.lg,
    borderRadius: Radius.xxl,
    padding: Space.xxl,
    overflow: 'hidden',
  },
  heroLabel: { ...Font.labelL },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: Space.sm,
    marginBottom: Space.lg,
  },
  currency: { fontSize: 24, fontWeight: '500', marginRight: 4 },
  amountInt: { ...Font.numXL, fontSize: 44, ...Font.tabular },
  amountDec: { fontSize: 22, fontWeight: '500', ...Font.tabular },

  healthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  healthDot: { width: 7, height: 7, borderRadius: 3.5 },
  healthText: { ...Font.caption, flexShrink: 1 },

  barBlock: { marginTop: Space.xxl },
  track: {
    height: 8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  segment: { height: '100%', borderRadius: 4 },
  barLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Space.md,
  },
  legendRight: { alignItems: 'flex-end' },
  legendLabel: { ...Font.caption },
  legendValue: { ...Font.displayS, ...Font.tabular, marginTop: 2 },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    paddingBottom: Space.xs,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  exportText: { ...Font.labelL, fontWeight: '600' },
});