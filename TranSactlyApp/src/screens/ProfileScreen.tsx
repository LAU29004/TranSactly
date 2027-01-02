import { useNotifications } from '../components/Notifications';
import { useNotice } from '../components/Notice';
import AmbientLight from '../components/AmbientLight';
import { TypeSize } from '../theme/scale';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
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
      {sub ? (
        <Text style={[s.menuSub, { color: theme.textSecondary }]}>{sub}</Text>
      ) : null}
    </View>
    <MaterialCommunityIcons
      name="chevron-right"
      size={18}
      color={theme.textMuted}
    />
  </TouchableOpacity>
);

const ProfileScreen: React.FC = () => {
  const notifications=useNotifications();
  const [user, setUser] = useState<any>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const {show, notice} = useNotice();
  const { theme, isDark, mode, setMode } = useTheme();

  const navigation = useNavigation<any>();

  useEffect(() => {
    const loadUser = async () => {
      const data = await getUser();
      setUser(data);
    };
    loadUser();
  }, []);

  const handleLogout = () => show('Sign out of this device?', 'Sign out', async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch {
      setIsLoggingOut(false);
      show('Could not sign out. Try again.');
    }
  });

  const initial = (user?.name?.charAt(0) || 'U').toUpperCase();

  const themeOptions: { mode: ThemeMode; label: string; icon: string }[] = [
    { mode: 'dark', label: 'Dark', icon: 'weather-night' },
    { mode: 'light', label: 'Light', icon: 'white-balance-sunny' },
    { mode: 'system', label: 'System', icon: 'cellphone-cog' },
  ];

  return (
    <SafeAreaView edges={['top','left','right']} style={[s.safe, { backgroundColor: theme.bg }]}>
      <AmbientLight />
      <StatusBar barStyle={theme.statusBarStyle} backgroundColor={theme.bg} />

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Top Bar ── */}
        <View style={s.topBar}>
          <Text style={[Font.displayL, { color: theme.textPrimary }]}>
            Profile
          </Text>
          <Text style={[Font.labelM, { color: theme.gold, letterSpacing:1.4 }]}>
            CENTFLUENCE
          </Text>
        </View>

        <View
          style={[
            s.profileHero,
            { backgroundColor: theme.bgGlass, borderColor: theme.border, borderTopColor: theme.cardBorderHighlight },
          ]}
        >
          <View style={s.heroContent}>
            <View style={[s.avatarRing, { borderColor: theme.goldBorder }]}>
              <View style={[s.avatar, { backgroundColor: theme.bgElevated }]}>
                {user?.photo ? (
                  <Image source={{ uri: user.photo }} style={s.avatarImage} />
                ) : (
                  <Text style={[s.avatarInitials, { color: theme.gold }]}>
                    {initial}
                  </Text>
                )}
              </View>
              <View
                style={[
                  s.verifiedBadge,
                  { backgroundColor: theme.credit, borderColor: theme.bgCard },
                ]}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={11}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View style={s.profileMeta}>
              <Text style={[s.profileName, { color: theme.textPrimary }]}>
                {user?.name || 'Authorized Member'}
              </Text>
              {user?.email ? (
                <View style={s.emailRow}>
                  <MaterialCommunityIcons
                    name="email-check-outline"
                    size={13}
                    color={theme.textMuted}
                  />
                  <Text
                    style={[s.profileEmail, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {user.email}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* ── Appearance / Theme Selector ── */}
        <View style={s.sectionHeader}>
          <Text style={[s.sectionTitle, { color: theme.textMuted }]}>
            Appearance
          </Text>
        </View>
        <View
          style={[
            s.themeCard,
            { backgroundColor: theme.bgGlass, borderColor: theme.border },
          ]}
        >
          <View style={s.themeSelectorRow}>
            {themeOptions.map(opt => {
              const active = mode === opt.mode;
              return (
                <TouchableOpacity
                  key={opt.mode}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[
                    s.themeBtn,
                    active && [
                      s.themeBtnActive,
                      {
                        backgroundColor: theme.goldMuted,
                        borderColor: theme.goldBorder,
                      },
                    ],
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
        <View style={[s.listCard,{backgroundColor:theme.bgGlass,borderColor:theme.border}]}>
          <MenuCard icon="bell-outline" color={theme.gold} colorBg={theme.goldMuted}
            title={notifications.count ? "Notifications ("+notifications.count+")" : "Notifications"}
            sub="Inbox, reminders and savings goals" theme={theme} onPress={()=>notifications.open()}/>
        </View>
        <View style={s.sectionHeader}>
          <Text style={[s.sectionTitle, { color: theme.textMuted }]}>
            Privacy and security
          </Text>
        </View>
        <View
          style={[
            s.listCard,
            { backgroundColor: theme.bgGlass, borderColor: theme.border },
          ]}
        >
          <MenuCard
            icon="shield-lock-outline"
            color={theme.credit}
            colorBg={theme.creditBg}
            title="Inbox access off"
            sub="No message permissions required"
            theme={theme}
          />
          <MenuCard
            icon="database-lock-outline"
            color={theme.gold}
            colorBg={theme.goldMuted}
            title="Separate modes"
            sub="Demo activity stays separate from manual entries"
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
          style={[
            s.logoutBtn,
            { backgroundColor: theme.debitBg, borderColor: theme.border },
          ]}
          onPress={handleLogout}
          activeOpacity={0.8}
          disabled={isLoggingOut}
        >
          <MaterialCommunityIcons
            name="logout-variant"
            size={18}
            color={theme.debit}
          />
          <Text style={[s.logoutText, { color: theme.debit }]}>Log out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ── Logout Loading Overlay ── */}
      <Modal
        visible={isLoggingOut}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <View style={s.overlayBackdrop}>
          <View
            style={[
              s.overlayCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.border },
            ]}
          >
            <ActivityIndicator size="large" color={theme.gold} />
            <Text style={[s.overlayTitle, { color: theme.textPrimary }]}>
              Signing out…
            </Text>
            <Text style={[s.overlaySub, { color: theme.textSecondary }]}>
              Closing active session securely
            </Text>
          </View>
        </View>
      </Modal>
      {notice}
    </SafeAreaView>
  );
};

export default ProfileScreen;

const s = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Space.lg,
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Space.lg,
  },
  profileHero: {
    borderRadius: Radius.xl,
    padding: Space.xl,
    borderWidth: 1,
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
    padding: 4,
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
    fontSize: TypeSize.heading,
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
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
    marginTop: Space.xs,
  },
  tierText: {
    fontSize: TypeSize.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionHeader: {
    marginBottom: Space.sm,
    paddingHorizontal: Space.xs,
  },
  sectionTitle: {
    ...Font.displayS,
  },
  themeCard: {
    borderRadius: Radius.lg,
    padding: Space.sm,
    borderWidth: 1,
    marginBottom: Space.xl,
  },
  themeSelectorRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  themeBtn: {
    flex: 1,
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
    gap: 4,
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
