import { TypeSize } from '../../theme/scale';
import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.gold,
    paddingVertical: Space.sm + 2,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.full,
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: {
    fontSize: TypeSize.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: Colors.textInverse,
  },
});

export default styles;
