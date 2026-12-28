import { StyleSheet } from 'react-native';
import { Colors, Space, Font } from '../theme';

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    paddingHorizontal: Space.lg,
    paddingBottom: 110,
  },
  loadingcenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.md,
    backgroundColor: Colors.bg,
  },
  loadingText: {
    ...Font.bodyS,
    color: Colors.textSecondary,
    letterSpacing: 0.2,
  },
});

export default styles;
