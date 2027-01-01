import { TypeSize } from '../../theme/scale';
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
import LinearGradient from 'react-native-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { Space, Radius, Font } from '../../theme';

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
  sourceLabel?: string;
  dashboardStats: DashboardStats;
  homeData?: any;
  heroFade: Animated.Value;
  heroSlide: Animated.Value;
  onReports: () => void;
  onChat: () => void;
  onMoney?: () => void;
  onProfile: () => void;
  onExportExcel: () => void;
  /** e.g. "in the last month" */
  periodLabel?: string;
}

const HomeHeader: React.FC<HomeHeaderProps> = ({
  sourceLabel,
  dashboardStats,
  homeData,
  heroFade,
  heroSlide,
  onExportExcel,
  onReports,
  onChat,
  onMoney,
  onProfile,
  periodLabel = 'in the last month',
}) => {
  const [hidden, setHidden] = useState(false);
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
    ? '#D6E3F0'
    : savings < 0
    ? '#FFB2BB'
    : healthy
    ? '#89E6C5'
    : '#FFDA8A';

  const initial = (user?.name?.charAt(0) || 'U').toUpperCase();
  const firstName = user?.name?.split(' ')[0];

  return (
    <>
      {/* Top bar */}
      <View style={s.topBar}>
        <View style={s.topLeft}>
          <TouchableOpacity
            onPress={onProfile}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={[s.avatar, { backgroundColor: theme.accentMuted }]}
          >
            {user?.photo ? (
              <Image source={{ uri: user.photo }} style={s.avatarImg} />
            ) : (
              <Text style={[s.avatarInitial, { color: theme.accent }]}>
                {initial}
              </Text>
            )}
          </TouchableOpacity>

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
            { backgroundColor: theme.bgGlass, borderColor: theme.border },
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

      <Animated.View
        style={[
          s.hero,
          { backgroundColor: theme.heroBg },

          { opacity: heroFade, transform: [{ translateY: heroSlide }] },
        ]}
      >
        <LinearGradient
          colors={['#10243C', '#19334F', '#284963']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={s.waves}>
          <Svg width="100%" height="100%" viewBox="0 0 200 140">
            {Array.from({ length: 16 }, (_, i) => (
              <Path
                key={i}
                d={`M0 ${130 + i * 3} Q90 ${143 - i * 4} 135 ${
                  70 - i * 3
                } T220 ${20 + i * 4}`}
                fill="none"
                stroke={'#FFD798'}
                strokeOpacity={0.14}
              />
            ))}
          </Svg>
        </View>
        <View style={s.titleRow}>
          <View style={{flex:1,gap:4}}>
            <Text style={[Font.labelM,{color:'#FFDB96',letterSpacing:0.6}]}>{sourceLabel}</Text>
          <Text style={[s.heroLabel, { color: '#FFFFFF' }]}>
            Spent {periodLabel}
          </Text>
          </View>
          <TouchableOpacity
            style={s.eye}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? 'Show summary amounts' : 'Hide summary amounts'
            }
            onPress={() => setHidden(v => !v)}
          >
            <MaterialCommunityIcons
              name={hidden ? 'eye-off-outline' : 'eye-outline'}
              color={'#FFFFFF'}
              size={21}
            />
          </TouchableOpacity>
        </View>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[s.amountInt, { color: '#FFFFFF' }]}
        >
          {hidden ? (
            '₹ ••••'
          ) : (
            <>
              ₹{intFormatted}
              <Text style={[s.amountDec, { color: '#D6E3F0' }]}>
                .{decPart}
              </Text>
            </>
          )}
        </Text>
        <View
          style={[s.healthPill, { backgroundColor: 'rgba(255,255,255,0.10)' }]}
        >
          <View style={[s.healthDot, { backgroundColor: healthDot }]} />
          <Text style={[s.healthText, { color: '#FFFFFF' }]}>{healthText}</Text>
        </View>

        {hasIncome && (
          <View style={s.barBlock}>
            <View style={[s.track, { backgroundColor: '#39536C' }]}>
              <View
                style={[
                  s.segment,
                  { width: `${spentPct}%`, backgroundColor: '#F4CD89' },
                ]}
              />
              {savedPct > 0 && (
                <View
                  style={[
                    s.segment,
                    {
                      width: `${savedPct}%`,
                      backgroundColor: '#89E6C5',
                    },
                  ]}
                />
              )}
            </View>

            <View style={s.barLegend}>
              <View>
                <Text style={[s.legendLabel, { color: '#D6E3F0' }]}>
                  Income
                </Text>
                <Text style={[s.legendValue, { color: '#FFFFFF' }]}>
                  {hidden ? '••••' : formatCompactINR(income)}
                </Text>
              </View>
              <View style={s.legendRight}>
                <Text style={[s.legendLabel, { color: '#D6E3F0' }]}>Saved</Text>
                <Text
                  style={[
                    s.legendValue,
                    { color: savings < 0 ? '#FFB2BB' : '#89E6C5' },
                  ]}
                >
                  {hidden ? '••••' : formatCompactINR(savings)}
                </Text>
              </View>
            </View>
          </View>
        )}
      </Animated.View>

      <View
        style={[
          s.shortcuts,
          {
            backgroundColor: theme.bgGlass,
            borderColor: theme.cardBorderHighlight,
          },
        ]}
      >
        {[
          {
            label: 'Reports',
            press: onReports,
            color: theme.info,
          },
          {
            label: 'Ask AI',
            press: onChat,
            color: theme.accent,
          },
          {
            label: 'Export',
            press: onExportExcel,
            color: theme.credit,
          },
          ...(onMoney
            ? [{ label: 'Money', press: onMoney, color: theme.textPrimary }]
            : []),
        ].map(item => (
          <TouchableOpacity
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={item.press}
            style={s.shortcut}
          >
            <View style={[s.circle, { backgroundColor: theme.bgElevated }]}>
              <MaterialCommunityIcons
                name={
                  (
                    {
                      Reports: 'chart-bar',
                      'Ask AI': 'chat-outline',
                      Export: 'tray-arrow-down',
                      Money: 'wallet-outline',
                    } as Record<string, string>
                  )[item.label]
                }
                size={20}
                color={item.color}
              />
            </View>
            <Text style={[Font.labelM, { color: theme.textPrimary }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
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
  avatarInitial: { fontSize: TypeSize.body, fontWeight: '700' },
  greetingCol: { flex: 1, gap: 4 },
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
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#36516B',
    overflow: 'hidden',
  },

  waves: { position: 'absolute', right: -22, top: 8, width: 195, height: 142 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  eye: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  heroLabel: { ...Font.bodyM, fontWeight: '500' },
  amountInt: {
    ...Font.tabular,
    fontSize: TypeSize.display,
    fontWeight: '600',
    letterSpacing: -1.3,
    marginBottom: 16,
  },
  amountDec: { fontSize: TypeSize.heading, fontWeight: '500', ...Font.tabular },

  healthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  healthDot: { width: 7, height: 7, borderRadius: 3.5 },
  healthText: { ...Font.caption, flexShrink: 1 },

  barBlock: { marginTop: 16 },
  track: {
    height: 6,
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
  legendValue: { ...Font.numS, marginTop: 4 },

  shortcuts: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: Space.lg,
    marginTop: 8,
    borderRadius: 24,
    padding: 8,
    borderWidth: 1,
  },
  shortcut: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
