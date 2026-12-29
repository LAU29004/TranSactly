import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { SpendingCategory } from '../../utils/dashboardCalculations';
import { useTheme } from '../../context/ThemeContext';

// ── Category color palette — cycles through 8 distinct hues ───────────────────
const CATEGORY_PALETTE = [
  '#D4AF37', // champagne gold
  '#38BDF8', // sky
  '#818CF8', // indigo
  '#F43F5E', // rose
  '#F59E0B', // amber
  '#2DD4BF', // teal
  '#A78BFA', // violet
  '#94A3B8', // slate
];

// ── Category → MaterialCommunityIcons icon name ────────────────────────────────
const CATEGORY_ICONS: Record<string, string> = {
  'Food':             'food-fork-drink',
  'Shopping':         'shopping-outline',
  'Travel':           'airplane',
  'Entertainment':    'movie-open-outline',
  'Healthcare':       'hospital-box-outline',
  'Education':        'school-outline',
  'Utilities':        'lightning-bolt-outline',
  'Transport':        'car-outline',
  'Home Improvement': 'hammer-wrench',
  'Other':            'dots-horizontal-circle-outline',
};

const getIcon = (name: string): string =>
  CATEGORY_ICONS[name] ?? 'tag-outline';

const formatCurrency = (amount: number): string =>
  amount >= 1_00_000
    ? `₹${(amount / 1_00_000).toFixed(1)}L`
    : amount >= 1_000
    ? `₹${(amount / 1_000).toFixed(1)}K`
    : `₹${amount.toFixed(0)}`;

// ── Props ──────────────────────────────────────────────────────────────────────
interface SpendingBreakdownCardProps {
  categories: SpendingCategory[];
}

// ── Component ──────────────────────────────────────────────────────────────────
const SpendingBreakdownCard: React.FC<SpendingBreakdownCardProps> = ({
  categories,
}) => {
  const { theme } = useTheme();

  // Enrich with stable colors, sort descending by amount
  const enriched = useMemo(
    () =>
      [...categories]
        .sort((a, b) => b.amount - a.amount)
        .map((cat, i) => ({
          ...cat,
          color:      CATEGORY_PALETTE[i % CATEGORY_PALETTE.length],
          icon:       getIcon(cat.name),
          colorMuted: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length] + '22',
        })),
    [categories],
  );

  const maxAmount = useMemo(
    () => (enriched.length > 0 ? enriched[0].amount : 1),
    [enriched],
  );

  const totalAmount = useMemo(
    () => enriched.reduce((s, c) => s + c.amount, 0),
    [enriched],
  );

  // ── Empty state ──────────────────────────────────────────────────────────────
  if (enriched.length === 0) {
    return (
      <View style={[s.card, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
        <View style={s.header}>
          <View style={s.titleRow}>
            <View style={[s.titleAccent, { backgroundColor: theme.gold }]} />
            <Text style={[s.headerTitle, { color: theme.gold }]}>SPENDING BREAKDOWN</Text>
          </View>
          <MaterialCommunityIcons
            name="chart-bar"
            size={15}
            color={theme.gold}
          />
        </View>

        <View style={s.emptyWrap}>
          {/* Concentric rings */}
          <View style={[s.ring, s.ring3, { borderColor: theme.gold + '10' }]} />
          <View style={[s.ring, s.ring2, { borderColor: theme.gold + '15' }]} />
          <View style={[s.ring, s.ring1, { borderColor: theme.gold + '25' }]} />

          <View style={[s.emptyIconWrap, { backgroundColor: theme.goldMuted }]}>
            <MaterialCommunityIcons
              name="chart-timeline-variant-shimmer"
              size={36}
              color={theme.gold}
            />
          </View>
          <Text style={[s.emptyTitle, { color: theme.textPrimary }]}>No Spending Data</Text>
          <Text style={[s.emptySubtitle, { color: theme.textSecondary }]}>
            Use Money to record an expense or explore Demo mode.
          </Text>
        </View>
      </View>
    );
  }

  // ── Main render ──────────────────────────────────────────────────────────────
  return (
    <View style={[s.card, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>

      {/* ── Header ── */}
      <View style={s.header}>
        <View style={s.titleRow}>
          <View style={[s.titleAccent, { backgroundColor: theme.gold }]} />
          <Text style={[s.headerTitle, { color: theme.gold }]}>SPENDING BREAKDOWN</Text>
        </View>
        <MaterialCommunityIcons
          name="chart-bar"
          size={15}
          color={theme.gold}
        />
      </View>

      {/* ── Total summary pill ── */}
      <View style={[s.totalPill, { backgroundColor: theme.bgInput, borderColor: theme.borderLight }]}>
        <View style={s.totalLeft}>
          <View style={[s.totalIconWrap, { backgroundColor: theme.goldMuted }]}>
            <MaterialCommunityIcons
              name="swap-horizontal-bold"
              size={14}
              color={theme.gold}
            />
          </View>
          <View>
            <Text style={[s.totalLabel, { color: theme.textMuted }]}>TOTAL SPEND</Text>
            <Text style={[s.totalValue, { color: theme.textPrimary }]}>{formatCurrency(totalAmount)}</Text>
          </View>
        </View>
        <View style={s.totalRight}>
          <Text style={[s.totalCatCount, { color: theme.gold }]}>{enriched.length}</Text>
          <Text style={[s.totalCatLabel, { color: theme.textMuted }]}>categories</Text>
        </View>
      </View>

      {/* ── Ranked horizontal bars ── */}
      <View style={s.barList}>
        {enriched.map((cat, index) => {
          const fillRatio  = maxAmount > 0 ? cat.amount / maxAmount : 0;
          const fillWidth  = `${Math.max(4, fillRatio * 100)}%` as `${number}%`;

          return (
            <View key={cat.name} style={s.barItem}>

              {/* Row 1: rank + icon + name + amount */}
              <View style={s.barMeta}>
                <Text style={[s.barRank, { color: theme.textMuted }]}>#{index + 1}</Text>

                <View style={[s.barIcon, { backgroundColor: cat.colorMuted }]}>
                  <MaterialCommunityIcons
                    name={cat.icon}
                    size={13}
                    color={cat.color}
                  />
                </View>

                <Text style={[s.barName, { color: theme.textSecondary }]} numberOfLines={1}>
                  {cat.name}
                </Text>

                <View style={s.barRight}>
                  <Text style={[s.barAmount, { color: theme.textPrimary }]}>
                    {formatCurrency(cat.amount)}
                  </Text>
                  <View style={[s.percentBadge, { backgroundColor: cat.color + '18' }]}>
                    <Text style={[s.percentText, { color: theme.textPrimary }]}>
                      {cat.percent}%
                    </Text>
                  </View>
                </View>
              </View>

              {/* Row 2: fill bar */}
              <View style={s.barTrackRow}>
                <View style={s.barTrackSpacer} />
                <View style={[s.barTrack, { backgroundColor: theme.bgSurface }]}>
                  <View
                    style={[
                      s.barFill,
                      { width: fillWidth, backgroundColor: cat.color },
                    ]}
                  />
                </View>
              </View>

              {/* Divider — skip after last item */}
              {index < enriched.length - 1 && (
                <View style={[s.barDivider, { backgroundColor: theme.border }]} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default SpendingBreakdownCard;

// ── Layout Dimensions ──────────────────────────────────────────────────────────
const RANK_W  = 22;
const ICON_W  = 26;
const GAP     = 8;
const SPACER  = RANK_W + ICON_W + GAP * 2;

const s = StyleSheet.create({
  card: {
    borderRadius:       20,
    borderWidth:        1,
    padding:            20,
    marginHorizontal:   16,
    marginVertical:     10,
    shadowColor:        '#000',
    shadowOpacity:      0.06,
    shadowRadius:       20,
    shadowOffset:       { width: 0, height: 6 },
    elevation:          5,
  },

  // ── Header ──
  header: {
    flexDirection:    'row',
    justifyContent:   'space-between',
    alignItems:       'center',
    marginBottom:     18,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
  },
  titleAccent: {
    width:             3,
    height:            14,
    borderRadius:      2,
  },
  headerTitle: {
    fontSize:        11,
    fontWeight:      '700',
    letterSpacing:   2,
  },

  // ── Total pill ──
  totalPill: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    borderRadius:      14,
    borderWidth:       1,
    paddingHorizontal: 14,
    paddingVertical:   12,
    marginBottom:      20,
  },
  totalLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           10,
  },
  totalIconWrap: {
    width:             34,
    height:            34,
    borderRadius:      10,
    alignItems:        'center',
    justifyContent:    'center',
  },
  totalLabel: {
    fontSize:        9,
    fontWeight:      '700',
    letterSpacing:   1.5,
    marginBottom:    2,
  },
  totalValue: {
    fontSize:       17,
    fontWeight:     '800',
    letterSpacing:  -0.5,
  },
  totalRight: {
    alignItems: 'flex-end',
  },
  totalCatCount: {
    fontSize:       22,
    fontWeight:     '900',
    letterSpacing:  -1,
  },
  totalCatLabel: {
    fontSize:       10,
    fontWeight:     '600',
  },

  // ── Bar list ──
  barList: {
    gap: 0,
  },
  barItem: {
    gap: 6,
  },

  barMeta: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           GAP,
  },
  barRank: {
    fontSize:       11,
    fontWeight:     '700',
    width:          RANK_W,
    textAlign:      'right',
  },
  barIcon: {
    width:             ICON_W,
    height:            ICON_W,
    borderRadius:      7,
    alignItems:        'center',
    justifyContent:    'center',
  },
  barName: {
    flex:           1,
    fontSize:       13,
    fontWeight:     '600',
  },
  barRight: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
  },
  barAmount: {
    fontSize:       13,
    fontWeight:     '700',
  },
  percentBadge: {
    paddingHorizontal: 6,
    paddingVertical:   2,
    borderRadius:      6,
  },
  percentText: {
    fontSize:       10,
    fontWeight:     '700',
  },

  barTrackRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           GAP,
  },
  barTrackSpacer: {
    width: SPACER,
  },
  barTrack: {
    flex:              1,
    height:            6,
    borderRadius:      3,
    overflow:          'hidden',
  },
  barFill: {
    height:         '100%',
    borderRadius:   3,
  },

  barDivider: {
    height:            1,
    marginVertical:    10,
    marginLeft:        SPACER + GAP,
  },

  // ── Empty state ──
  emptyWrap: {
    alignItems:     'center',
    justifyContent:'center',
    paddingVertical: 40,
    position:      'relative',
  },
  ring: {
    position:      'absolute',
    borderRadius:  9999,
    borderWidth:   1,
  },
  ring1: {
    width:         96,
    height:        96,
  },
  ring2: {
    width:         130,
    height:        130,
  },
  ring3: {
    width:         166,
    height:        166,
  },
  emptyIconWrap: {
    width:             80,
    height:            80,
    borderRadius:      9999,
    alignItems:        'center',
    justifyContent:    'center',
    marginBottom:      18,
    zIndex:            1,
  },
  emptyTitle: {
    fontSize:       16,
    fontWeight:     '700',
    marginBottom:   6,
  },
  emptySubtitle: {
    fontSize:       13,
    fontWeight:     '400',
    textAlign:      'center',
    lineHeight:     20,
    paddingHorizontal: 12,
  },
});