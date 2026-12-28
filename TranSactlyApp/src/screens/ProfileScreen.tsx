import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { getUser } from '../services/auth/userStorage';
import { logout } from '../services/auth/logout';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { Space, Radius, Font, Shadow } from '../theme';

interface MenuCardProps {
  icon: string;
  color: string;
  colorBg: string;
  title: string;
  sub?: string;
  onPress?: () => void;
  theme: any;
}

const MenuCard: React.FC<MenuCardProps> = ({
  icon,
  color,
  colorBg,
  title,
  sub,
  onPress,
  theme,
}) => (
  <TouchableOpacity
    style={[s.menuRow, { borderBottomColor: theme.borderLight }]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={[s.menuIconBox, { backgroundColor: colorBg }]}>
      <MaterialCommunityIcons name={icon} size={19} color={color} />
    </View>
    <View style={s.menuContent}>
      <Text style={[s.menuTitle, { color: theme.textPrimary }]}>{title}</Text>
      {sub ? <Text style={[s.menuSub, { color: theme.textSecondary }]}>{sub}</Text> : null}
    </View>
    <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
  </TouchableOpacity>
);

const ProfileScreen: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { theme, isDark, mode, setMode } = useTheme();

  const navigation = useNavigation<any>();

  useEffect(() => {
    const loadUser = async () => {
      const data = await getUser();
      setUser(data);
    };
    loadUser();
  }, []);

  const handleLogout = () =>
    Alert.alert('Logout', 'Are you sure you want to securely end your session?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          setIsLoggingOut(true);
          try {
            await logout();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          } catch (e) {
            setIsLoggingOut(false);
            Alert.alert('Error', 'Something went wrong while logging out. Please try again.');
          }
        },
      },
    ]);

  const initial = (user?.name?.charAt(0) || 'U').toUpperCase();

  const themeOptions: { mode: ThemeMode; label: string; icon: string }[] = [
    { mode: 'dark', label: 'Dark', icon: 'weather-night' },
    { mode: 'light', label: 'Light', icon: 'white-balance-sunny' },
    { mode: 'system', label: 'System', icon: 'cellphone-cog' },
  ];

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={theme.statusBarStyle} backgroundColor={theme.bg} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ── Top Bar ── */}
        <View style={s.topBar}>
          <View style={s.brandRow}>
            <View style={[s.brandIcon, { backgroundColor: theme.goldMuted, borderColor: theme.goldBorder }]}>
              <MaterialCommunityIcons name="shield-check" size={16} color={theme.gold} />
            </View>
            <Text style={[s.brandName, { color: theme.textPrimary }]}>
              Tran<Text style={{ color: theme.gold }}>Sactly</Text>
            </Text>
          </View>
          <View style={[s.badgeVerified, { backgroundColor: theme.creditBg, borderColor: theme.borderGreen }]}>
            <View style={[s.liveDot, { backgroundColor: theme.credit }]} />
            <Text style={[s.badgeVerifiedText, { color: theme.credit }]}>SECURE</Text>
          </View>
        </View>

        {/* ── Profile Hero Card ── */}
        <View style={[s.profileHero, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
          <View style={s.heroContent}>
            <View style={[s.avatarRing, { borderColor: theme.goldBorder }]}>
              <View style={[s.avatar, { backgroundColor: theme.bgElevated }]}>
                {user?.photo ? (
                  <Image source={{ uri: user.photo }} style={s.avatarImage} />
                ) : (
                  <Text style={[s.avatarInitials, { color: theme.gold }]}>{initial}</Text>
                )}
              </View>
              <View style={[s.verifiedBadge, { backgroundColor: theme.credit, borderColor: theme.bgCard }]}>
                <MaterialCommunityIcons name="check" size={11} color="#FFFFFF" />
              </View>
            </View>

            <View style={s.profileMeta}>
              <Text style={[s.profileName, { color: theme.textPrimary }]}>{user?.name || 'Authorized Member'}</Text>
              {user?.email ? (
                <View style={s.emailRow}>
                  <MaterialCommunityIcons name="email-check-outline" size={13} color={theme.textMuted} />
                  <Text style={[s.profileEmail, { color: theme.textSecondary }]} numberOfLines={1}>
                    {user.email}
                  </Text>
                </View>
              ) : null}
              <View style={[s.tierPill, { backgroundColor: theme.goldMuted, borderColor: theme.goldBorder }]}>
                <MaterialCommunityIcons name="crown-outline" size={12} color={theme.gold} />
                <Text style={[s.tierText, { color: theme.gold }]}>SOVEREIGN PRIVATE LEDGER</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Appearance / Theme Selector ── */}
        <View style={s.sectionHeader}>
          <Text style={[s.sectionTitle, { color: theme.textMuted }]}>APPEARANCE</Text>
        </View>
        <View style={[s.themeCard, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
          <View style={s.themeSelectorRow}>
            {themeOptions.map(opt => {
              const active = mode === opt.mode;
              return (
                <TouchableOpacity
                  key={opt.mode}
                  style={[
                    s.themeBtn,
                    active && [s.themeBtnActive, { backgroundColor: theme.goldMuted, borderColor: theme.goldBorder }],
                  ]}
                  onPress={() => setMode(opt.mode)}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={opt.icon}
                    size={18}
                    color={active ? theme.gold : theme.textMuted}
                  />
                  <Text
                    style={[
                      s.themeBtnText,
                      { color: active ? theme.gold : theme.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Security & Privacy Ledger ── */}
        <View style={s.sectionHeader}>
          <Text style={[s.sectionTitle, { color: theme.textMuted }]}>PRIVACY & COMPLIANCE</Text>
        </View>
        <View style={[s.listCard, { backgroundColor: theme.bgCard, borderColor: theme.border }]}>
          <MenuCard
            icon="shield-lock-outline"
            color={theme.credit}
            colorBg={theme.creditBg}
            title="Edge-Device Sanitization"
            sub="Raw SMS messages are sanitized locally on-device"
            theme={theme}
          />
          <MenuCard
            icon="database-lock-outline"
            color={theme.gold}
            colorBg={theme.goldMuted}
            title="End-to-End Structured Storage"
            sub="Only sanitized financial entities are persisted"
            theme={theme}
          />
          <MenuCard
            icon="key-variant"
            color={theme.info}
            colorBg={theme.infoMuted}
            title="Encrypted Vault Storage"
            sub="Auth tokens secured in hardware-backed keystore"
            theme={theme}
          />
        </View>

        {/* ── Logout Action ── */}
        <TouchableOpacity
          style={[s.logoutBtn, { backgroundColor: theme.debitBg, borderColor: theme.border }]}
          onPress={handleLogout}
          activeOpacity={0.8}
          disabled={isLoggingOut}
        >
          <MaterialCommunityIcons name="logout-variant" size={18} color={theme.debit} />
          <Text style={[s.logoutText, { color: theme.debit }]}>SECURE LOGOUT</Text>
        </TouchableOpacity>

        {/* ── Intelligence Live Banner ── */}
        <View style={[s.banner, { backgroundColor: theme.bgSurface, borderColor: theme.border }]}>
          <View style={s.bannerTopRow}>
            <View style={[s.bannerLiveDot, { backgroundColor: theme.credit }]} />
            <Text style={[s.bannerLiveText, { color: theme.textMuted }]}>TRANSACTLY AI ENGINE ACTIVE</Text>
          </View>
          <Text style={[s.bannerTitle, { color: theme.textPrimary }]}>Private Wealth Intelligence</Text>
          <Text style={[s.bannerDesc, { color: theme.textSecondary }]}>
            Your financial telemetry is analyzed locally to categorize expenses and monitor anomalies while keeping full custody of your credentials.
          </Text>
          <View style={[s.bannerDivider, { backgroundColor: theme.border }]} />
          <View style={s.bannerFooterRow}>
            <MaterialCommunityIcons name="lock-check-outline" size={13} color={theme.credit} />
            <Text style={[s.bannerFooter, { color: theme.textMuted }]}>
              Zero Raw SMS Transmission • Fail-Closed Guarantee
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* ── Logout Loading Overlay ── */}
      <Modal visible={isLoggingOut} transparent animationType="fade" statusBarTranslucent>
        <View style={s.overlayBackdrop}>
          <View style={[s.overlayCard, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
            <ActivityIndicator size="large" color={theme.gold} />
            <Text style={[s.overlayTitle, { color: theme.textPrimary }]}>Securing Vault…</Text>
            <Text style={[s.overlaySub, { color: theme.textSecondary }]}>Closing active session securely</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default ProfileScreen;

const s = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Space.xl,
    paddingBottom: 48,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Space.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  brandName: {
    ...Font.displayS,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  badgeVerified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    paddingHorizontal: Space.md,
    paddingVertical: Space.xs,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeVerifiedText: {
    ...Font.labelS,
    letterSpacing: 1.2,
  },
  profileHero: {
    borderRadius: Radius.xl,
    padding: Space.xl,
    borderWidth: 1,
    ...Shadow.sm,
    marginBottom: Space.xl,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
  },
  avatarRing: {
    position: 'relative',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 24,
    fontWeight: '800',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    ...Font.displayS,
    fontWeight: '700',
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  profileEmail: {
    ...Font.bodyS,
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: Space.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
    marginTop: Space.xs,
  },
  tierText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionHeader: {
    marginBottom: Space.sm,
    paddingHorizontal: Space.xs,
  },
  sectionTitle: {
    ...Font.labelS,
  },
  themeCard: {
    borderRadius: Radius.lg,
    padding: Space.sm,
    borderWidth: 1,
    marginBottom: Space.xl,
    ...Shadow.xs,
  },
  themeSelectorRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.xs,
    paddingVertical: Space.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  themeBtnActive: {
    borderWidth: 1,
  },
  themeBtnText: {
    ...Font.labelM,
  },
  listCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Space.xl,
    ...Shadow.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Space.lg,
    borderBottomWidth: 1,
    gap: Space.md,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    ...Font.bodyL,
    fontWeight: '600',
  },
  menuSub: {
    ...Font.bodyS,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginBottom: Space.xl,
  },
  logoutText: {
    ...Font.labelM,
    letterSpacing: 1.2,
  },
  banner: {
    borderRadius: Radius.xl,
    padding: Space.xl,
    borderWidth: 1,
    gap: Space.sm,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  bannerLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bannerLiveText: {
    ...Font.labelS,
    letterSpacing: 1.2,
  },
  bannerTitle: {
    ...Font.displayS,
    fontWeight: '700',
  },
  bannerDesc: {
    ...Font.bodyS,
    lineHeight: 19,
  },
  bannerDivider: {
    height: 1,
    marginVertical: Space.xs,
  },
  bannerFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  bannerFooter: {
    ...Font.labelS,
    letterSpacing: 0.4,
    textTransform: 'none',
  },
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Space.xl,
  },
  overlayCard: {
    borderRadius: Radius.xl,
    padding: Space.xxl,
    alignItems: 'center',
    gap: Space.md,
    borderWidth: 1,
    minWidth: 220,
    ...Shadow.lg,
  },
  overlayTitle: {
    ...Font.displayS,
    fontWeight: '700',
  },
  overlaySub: {
    ...Font.bodyS,
  },
});
