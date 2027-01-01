import { TypeSize } from '../../theme/scale';
import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  securityCard: {
    marginHorizontal: 16,
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Space.lg,
    marginTop: Space.lg,
    marginBottom: Space.md,
  },
  securityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Space.md,
  },
  securityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  securityGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.credit,
  },
  securityTitle: {
    ...Font.labelM,
    color: Colors.textPrimary,
  },
  securityActivePill: {
    paddingHorizontal: Space.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.creditBg,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  securityActiveText: {
    fontSize: TypeSize.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: Colors.credit,
  },
  securityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  securityItem: {
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    backgroundColor: Colors.bgElevated,
    borderRadius: Radius.md,
    padding: Space.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  securityItemLabel: {
    ...Font.labelS,
    color: Colors.textMuted,
    fontSize: TypeSize.caption,
  },
  securityItemValue: {
    ...Font.labelS,
    color: Colors.credit,
    fontSize: TypeSize.caption,
  },
});

export default styles;
