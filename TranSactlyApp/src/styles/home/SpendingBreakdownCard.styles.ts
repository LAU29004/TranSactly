import { TypeSize } from '../../theme/scale';
import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  chartSection: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Space.lg,
    marginBottom: Space.md,
    marginTop: Space.sm,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Space.md,
  },
  chartTitle: {
    ...Font.labelM,
    color: Colors.textSecondary,
  },

  // Pie Chart Wrapper
  pieChartWrapper: {
    alignItems: 'center',
    marginBottom: Space.md,
  },
  pieChartContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Custom Legend
  customLegend: {
    width: '100%',
    gap: Space.xs,
    marginBottom: Space.md,
    paddingTop: Space.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.xs,
  },
  legendColorBox: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  legendCategoryName: {
    ...Font.bodyS,
    color: Colors.textPrimary,
    fontSize: TypeSize.caption,
  },
  legendAmount: {
    ...Font.labelS,
    color: Colors.textSecondary,
    fontSize: TypeSize.caption,
    fontWeight: '600',
  },
  legendPercentBox: {
    paddingHorizontal: Space.sm,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  legendPercent: {
    ...Font.labelS,
    fontSize: TypeSize.caption,
    fontWeight: '600',
    color: Colors.gold,
  },

  // Total Amount Display
  totalAmountBox: {
    alignItems: 'center',
    paddingVertical: Space.md,
    paddingHorizontal: Space.lg,
    backgroundColor: Colors.bgElevated,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Space.md,
  },
  totalAmountLabel: {
    ...Font.labelS,
    color: Colors.textMuted,
    fontSize: TypeSize.caption,
    marginBottom: 4,
  },
  totalAmountValue: {
    ...Font.displayM,
    color: Colors.textPrimary,
    fontSize: TypeSize.heading,
    fontWeight: '700',
    letterSpacing: -0.5,
  },

  // Category Details Grid
  categoryDetailsGrid: {
    gap: Space.xs,
  },
  categoryDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    backgroundColor: Colors.bgElevated,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryDetailDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryDetailName: {
    ...Font.bodyS,
    color: Colors.textPrimary,
    fontSize: TypeSize.caption,
    fontWeight: '500',
  },
  categoryDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  categoryDetailAmount: {
    ...Font.labelS,
    color: Colors.textSecondary,
    fontSize: TypeSize.caption,
    fontWeight: '600',
  },
  categoryDetailPercentBadge: {
    paddingHorizontal: Space.xs,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    backgroundColor: Colors.goldMuted,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
  },
  categoryDetailPercent: {
    ...Font.labelS,
    fontSize: TypeSize.caption,
    fontWeight: '700',
    color: Colors.gold,
  },
});

export default styles;
