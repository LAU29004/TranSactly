import Svg, { Circle } from 'react-native-svg';
import { Font } from '../../theme';
import { TypeSize } from '../../theme/scale';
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
      <View style={[s.card, { backgroundColor: theme.bgGlass, borderColor: theme.border }]}>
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
    <View style={[s.card, { backgroundColor: theme.bgGlass, borderColor: theme.border }]}>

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

      <View style={s.overview}>
        <View style={{width:104,height:104,alignItems:'center',justifyContent:'center'}}>
          <Svg width={104} height={104} style={StyleSheet.absoluteFill}>
            <Circle cx={52} cy={52} r={42} stroke="#334B64" strokeWidth={14} fill="none"/>
            {totalAmount>0 && enriched.map((cat,i)=>{
              const length = 2*Math.PI*42
              const share = cat.amount / totalAmount
              const start = enriched.slice(0,i).reduce((n,v)=>n+v.amount,0)/totalAmount
              return <Circle key={cat.name} cx={52} cy={52} r={42} fill="none" stroke={cat.color}
                strokeWidth={14} rotation={-90+360*start} origin="52,52"
                strokeDasharray={[length*share,length]}/>
            })}
          </Svg>
          <Text style={[Font.displayM,{color:'#fff'}]}>{enriched.length}</Text>
          <Text style={[Font.caption,{color:'#DCE6F4'}]}>categories</Text>
        </View>
        <View style={{flex:1,gap:8}}>
          <Text style={[Font.caption,{color:'#CFDCEA'}]}>Total spending</Text>
          <Text style={[Font.numM,{color:'#FFF'}]}>{formatCurrency(totalAmount)}</Text>
          <Text style={[Font.caption,{color:'#FFDF9E'}]}>{enriched[0].name} leads</Text>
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
  overview:{backgroundColor:'#142940',padding:16,borderRadius:24,flexDirection:'row',alignItems:'center',gap:16},
  card: {
    borderRadius:       20,
    borderWidth:        1,
    padding:            24,
    marginHorizontal:   16,
    marginVertical:     8,
    shadowColor:        '#000',
    shadowOpacity:      0.06,
    shadowRadius:       20,
    shadowOffset:       { width: 0, height: 6 },
    elevation: 0,
  },

  // ── Header ──
  header: {
    flexDirection:    'row',
    justifyContent:   'space-between',
    alignItems:       'center',
    marginBottom:     16,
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
    fontSize:        TypeSize.caption,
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
    paddingHorizontal: 16,
    paddingVertical:   16,
    marginBottom:      24,
  },
  totalLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
  },
  totalIconWrap: {
    width:             34,
    height:            34,
    borderRadius:      10,
    alignItems:        'center',
    justifyContent:    'center',
  },
  totalLabel: {
    fontSize:        TypeSize.caption,
    fontWeight:      '700',
    letterSpacing:   1.5,
    marginBottom:    4,
  },
  totalValue: {
    fontSize:       TypeSize.body,
    fontWeight:     '800',
    letterSpacing:  -0.5,
  },
  totalRight: {
    alignItems: 'flex-end',
  },
  totalCatCount: {
    fontSize:       TypeSize.heading,
    fontWeight:     '900',
    letterSpacing:  -1,
  },
  totalCatLabel: {
    fontSize:       TypeSize.caption,
    fontWeight:     '600',
  },

  // ── Bar list ──
  barList: {
    gap: 0,
  },
  barItem: {
    gap: 8,
  },

  barMeta: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           GAP,
  },
  barRank: {
    fontSize:       TypeSize.caption,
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
    fontSize:       TypeSize.caption,
    fontWeight:     '600',
  },
  barRight: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
  },
  barAmount: {
    fontSize:       TypeSize.caption,
    fontWeight:     '700',
  },
  percentBadge: {
    paddingHorizontal: 8,
    paddingVertical:   4,
    borderRadius:      6,
  },
  percentText: {
    fontSize:       TypeSize.caption,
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
    marginVertical:    8,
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
    marginBottom:      16,
    zIndex:            1,
  },
  emptyTitle: {
    fontSize:       TypeSize.body,
    fontWeight:     '700',
    marginBottom:   8,
  },
  emptySubtitle: {
    fontSize:       TypeSize.caption,
    fontWeight:     '400',
    textAlign:      'center',
    lineHeight:     24,
    paddingHorizontal: 16,
  },
});