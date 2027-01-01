import { TypeSize } from '../../theme/scale';
import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  periodSelector: {
    flexDirection: 'row',
    gap: Space.sm,
    marginBottom: Space.lg,
    marginTop: Space.sm,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: Space.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodBtnActive: {
    backgroundColor: Colors.gold,
    borderColor: Colors.gold,
  },
  periodBtnText: {
    ...Font.labelS,
    fontSize: TypeSize.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  periodBtnTextActive: {
    color: Colors.textInverse,
    fontWeight: '700',
  },
});

export default styles;
