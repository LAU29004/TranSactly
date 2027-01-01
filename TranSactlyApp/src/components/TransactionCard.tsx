import { TypeSize } from '../theme/scale';
import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Transaction } from '../types/Transaction';
import { Space, Font } from '../theme';
import { useTheme } from '../context/ThemeContext';

interface CategoryMeta {
  icon: string;
  color: string;
}

// Category colours stay clear of gold (the brand colour) so gold keeps its meaning.
const CATEGORY_META: Record<string, CategoryMeta> = {
  Food:               { icon: 'silverware-fork-knife',  color: '#F08A4B' },
  Dining:             { icon: 'silverware-fork-knife',  color: '#F08A4B' },
  Shopping:           { icon: 'shopping-outline',       color: '#E86AA6' },
  Electronics:        { icon: 'laptop',                 color: '#4FB3E8' },
  Travel:             { icon: 'airplane',               color: '#8F7CF0' },
  Transport:          { icon: 'car-outline',            color: '#2FBFAD' },
  Entertainment:      { icon: 'movie-open-outline',     color: '#B06AE8' },
  Income:             { icon: 'arrow-down-left',        color: '#34C78E' },
  Investments:        { icon: 'trending-up',            color: '#34C78E' },
  Subscriptions:      { icon: 'repeat',                 color: '#7F95F2' },
  Bills:              { icon: 'receipt-text-outline',   color: '#5B9BEF' },
  Utilities:          { icon: 'lightning-bolt-outline', color: '#3FB6D4' },
  Healthcare:         { icon: 'heart-pulse',            color: '#F2677A' },
  Education:          { icon: 'school-outline',         color: '#4FB3E8' },
  Transfer:           { icon: 'swap-horizontal',        color: '#8D9AB0' },
  'Home Improvement': { icon: 'hammer-wrench',          color: '#E8894A' },
};

const FALLBACK_META: CategoryMeta = {
  icon: 'credit-card-outline',
  color: '#8D9AB0',
};

const ICON_SIZE = 44;
const ROW_PADDING = Space.lg;

const formatAmount = (n: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const formatDay = (s: string) => {
  const d = new Date(s);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return 'Today';
  if (sameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const formatTime = (s: string) =>
  new Date(s).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

interface Props {
  transaction: Transaction;
}

const TransactionCard: React.FC<Props> = memo(({ transaction }) => {
  const { theme } = useTheme();
  const isCredit = transaction.type === 'credit';
  const meta = CATEGORY_META[transaction.category] ?? FALLBACK_META;

  const formatted = formatAmount(transaction.amount);
  const [intPart, decPart] = formatted.split('.');
  const day = formatDay(transaction.date);
  const time = formatTime(transaction.date);

  const amountColor = isCredit ? theme.creditText : theme.textPrimary;

  return (
    <View
      style={[s.row,{backgroundColor:theme.bgGlass,borderWidth:StyleSheet.hairlineWidth,borderColor:theme.borderLight}]}
      accessible
      accessibilityLabel={`${transaction.merchant}, ${transaction.category}. ${
        isCredit ? 'Received' : 'Spent'
      } ${formatted} rupees, ${day} at ${time}`}
    >
      <View style={[s.icon, { backgroundColor: meta.color + '1F' }]}>
        <MaterialCommunityIcons name={meta.icon} size={20} color={meta.color} />
      </View>

      <View style={s.main}>
        <Text style={[s.merchant, { color: theme.textPrimary }]} numberOfLines={1}>
          {transaction.merchant}
        </Text>
        <Text style={[s.category, { color: theme.textMuted }]} numberOfLines={1}>
          {transaction.category}
        </Text>
      </View>

      <View style={s.right}>
        <Text style={[s.amount, { color: amountColor }]}>
          {isCredit ? '+' : '\u2212'}₹{intPart}
          <Text style={[s.amountDec, { color: isCredit ? theme.credit : theme.textSecondary }]}>
            .{decPart}
          </Text>
        </Text>
        <Text style={[s.when, { color: theme.textMuted }]}>
          {day}, {time}
        </Text>
      </View>

    </View>
  );
});

export default TransactionCard;

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginHorizontal:16,
    marginBottom:8,
    borderRadius:16,
    paddingVertical: 16,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    gap: 4,
  },
  merchant: {
    ...Font.bodyL,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  category: {
    ...Font.caption,
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amount: {
    ...Font.numM,
    fontSize: TypeSize.body,
    lineHeight: 24,
  },
  amountDec: {
    ...Font.numS,
    fontSize: TypeSize.caption,
    fontWeight: '500',
  },
  when: {
    ...Font.caption,
    fontSize: TypeSize.caption,
  },
  separator: {
    position: 'absolute',
    bottom: 0,
    left: ROW_PADDING + ICON_SIZE + Space.md,
    right: ROW_PADDING,
    height: StyleSheet.hairlineWidth,
  },
});