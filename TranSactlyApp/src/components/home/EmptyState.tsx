import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Space, Radius, Font, Shadow } from '../../theme';
import { PermState } from '../../services/smsPermissions';
import { useTheme } from '../../context/ThemeContext';

interface EmptyStateProps {
  permState?: PermState;
  message?: string;
  icon?: string;
  onRequest?: () => void;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  permState,
  message,
  icon = 'inbox-outline',
  onRequest,
}) => {
  const { theme } = useTheme();

  // If using old-style props (permState + onRequest)
  if (permState && onRequest) {
    const isUnavailable = permState === 'unavailable';
    const isDenied = permState === 'denied';

    return (
      <View style={styles.container}>
        <View style={[styles.iconBox, { backgroundColor: theme.goldMuted, borderColor: theme.goldBorder }]}>
          <View style={[styles.iconInner, { backgroundColor: theme.bgElevated }]}>
            <MaterialCommunityIcons
              name={
                isDenied || isUnavailable
                  ? 'alert-circle-outline'
                  : 'shield-search'
              }
              size={36}
              color={theme.gold}
            />
          </View>
        </View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {isUnavailable
            ? 'Not Available on iOS'
            : isDenied
            ? 'Permission Denied'
            : 'Awaiting Bank Messages'}
        </Text>
        <Text style={[styles.desc, { color: theme.textSecondary }]}>
          {isUnavailable
            ? 'SMS transaction parsing is currently supported on Android devices.'
            : isDenied
            ? 'SMS access was denied. Grant permission in Settings to enable automated transaction parsing.'
            : 'Grant SMS permission so TranSactly can securely and privately analyze your transaction messages on-device.'}
        </Text>
        {!isUnavailable && (
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: theme.gold }]}
            onPress={onRequest}
            activeOpacity={0.85}
            accessibilityLabel={
              isDenied ? 'Open device settings' : 'Grant SMS permission'
            }
            accessibilityRole="button"
          >
            <Text style={[styles.btnText, { color: theme.textInverse }]}>
              {isDenied ? 'OPEN SETTINGS' : 'ENABLE MESSAGE SCANNING'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // New-style props (message + icon)
  return (
    <View style={styles.container}>
      <MaterialCommunityIcons
        name={icon}
        size={32}
        color={theme.textMuted}
        style={{ marginBottom: Space.md }}
      />
      <Text style={[styles.desc, { color: theme.textSecondary }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Space.xxl,
    paddingHorizontal: Space.xl,
    gap: Space.lg,
  },
  iconBox: {
    width: 88,
    height: 88,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.sm,
  },
  iconInner: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Font.displayS,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    ...Font.bodyM,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 290,
  },
  btn: {
    height: 48,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xxl,
    marginTop: Space.sm,
    ...Shadow.gold,
  },
  btnText: {
    ...Font.labelM,
    fontSize: 11,
    letterSpacing: 1.2,
  },
});

export default EmptyState;
