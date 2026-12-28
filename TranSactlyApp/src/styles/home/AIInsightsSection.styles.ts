import { StyleSheet } from 'react-native';
import { Colors, Space, Radius, Font } from '../../theme';

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Space.md,
    marginTop: Space.lg,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  sectionTitle: {
    ...Font.labelM,
    color: Colors.textSecondary,
  },
  sectionAction: {
    ...Font.labelS,
    color: Colors.gold,
  },
  insightScroll: {
    paddingRight: Space.sm,
    gap: Space.sm,
    marginBottom: Space.sm,
  },
});

export default styles;
