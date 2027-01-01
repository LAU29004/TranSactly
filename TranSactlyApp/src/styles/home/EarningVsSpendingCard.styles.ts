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
    marginBottom: Space.lg,
  },
  chartTitle: {
    ...Font.labelM,
    color: Colors.textSecondary,
  },
  barChartContainer: {
    alignItems: 'center',
    marginBottom: Space.md,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Space.xl,
    paddingTop: Space.xs,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    ...Font.labelS,
    color: Colors.textSecondary,
    fontSize: TypeSize.caption,
    textTransform: 'none',
  },
  noDataText: {
    ...Font.bodyS,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: Space.xl,
  },
});

export default styles;
