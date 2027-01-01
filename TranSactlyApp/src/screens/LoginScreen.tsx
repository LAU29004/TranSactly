import AmbientLight from '../components/AmbientLight';
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Space, Font } from '../theme';
import { useTheme } from '../context/ThemeContext';
import GoogleSignin from '../services/auth/googleAuth';
import { loginWithGoogle } from '../services/api/authApi';

import { saveToken } from '../services/auth/authStorage';
import { saveUser } from '../services/auth/userStorage';
import { clearToken } from '../services/auth/authStorage';
const LoginScreen: React.FC = () => {
  const { theme } = useTheme();
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await GoogleSignin.hasPlayServices();

      const result = await GoogleSignin.signIn();

      const idToken = result.data?.idToken;
      if (!idToken || !result.data) {
        return;
      }

      if (!idToken) {
        return;
      }

      const response = await loginWithGoogle(idToken);

      await clearToken();

      await saveUser({
        id: response.user_id,
        name: response.name,
        email: response.email,
        photo: result.data.user.photo,
      });

      await saveToken(response.access_token,response.refresh_token);

      navigation.replace('MainTabs');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const navigation = useNavigation<any>();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <AmbientLight />
      <StatusBar barStyle={theme.statusBarStyle} backgroundColor={theme.bg} />
      <ScrollView contentContainerStyle={styles.container}>
        <View
          style={[
            styles.medallion,
            {
              backgroundColor: theme.accentMuted,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <Image
            source={require('../assets/screenLogo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={[Font.displayL, { color: theme.textPrimary }]}>
          cent<Text style={{ color: theme.gold }}>fluence</Text>
        </Text>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>
          Welcome back
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Use the same Google account on your phone and the web.
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgGlass, borderColor: theme.border, borderTopColor: theme.cardBorderHighlight },
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            disabled={busy}
            onPress={signIn}
            style={[styles.cta, { backgroundColor: theme.textPrimary }]}
          >
            {busy ? (
              <ActivityIndicator color={theme.textInverse} />
            ) : (
              <Text style={[Font.labelL, { color: theme.bg }]}>
                Continue with Google
              </Text>
            )}
          </TouchableOpacity>
          {failed && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.note, { color: theme.danger }]}
            >
              Sign-in didn’t finish. Please try again.
            </Text>
          )}
          <Text style={[styles.note, { color: theme.textSecondary }]}>
            By signing in, you agree to our Terms and Privacy Policy.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.xl,
    paddingVertical: 48,
  },
  medallion: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.md,
  },
  logo: { width: 80, height: 80 },
  heading: {
    ...Font.displayXL,
    textAlign: 'center',
    marginTop: 32,
    maxWidth: 340,
  },
  body: { ...Font.bodyL, textAlign: 'center', marginTop: 16, maxWidth: 320 },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    borderWidth: 1,
    borderRadius: 24,
    marginTop: 48,
  },
  cta: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    padding: 16,
  },
  note: { ...Font.bodyS, textAlign: 'center', marginTop: 16 },
});
export default LoginScreen;
