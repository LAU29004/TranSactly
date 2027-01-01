import { TypeSize } from '../../theme/scale';
import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  smsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Space.sm,
    paddingHorizontal: Space.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignSelf: 'flex-start',
  },
  smsBadgeText: {
    ...Font.labelS,
    fontSize: TypeSize.caption,
    color: Colors.textMuted,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});

export default styles;
