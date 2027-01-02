import { NotificationProvider } from '../components/Notifications';
import { TypeSize } from '../theme/scale';
import React from 'react';
import { View, Text, Pressable, StyleSheet, Keyboard } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TransactionProvider } from '../context/TransactionContext';
import { LedgerProvider } from '../context/LedgerContext';
import MoneyScreen from '../screens/MoneyScreen';
import HomeScreen from '../screens/HomeScreen';
import FilterScreen from '../screens/FilterScreen';
import ChatScreen from '../screens/ChatScreen';
import ProfileScreen from '../screens/ProfileScreen';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../context/ThemeContext';
import LoginScreen from '../screens/LoginScreen';
import SplashScreen from '../screens/SplashScreen';
import TranSactlyOnboardingScreen from '../screens/TranSactlyOnboarding';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

export type RootTabParamList = {
  Home: undefined;
  Filter: undefined;
  Money: undefined;
  Chat: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createNativeStackNavigator();

const tabs = {
  Home: { label: 'Home', icon: 'home-outline' },
  Filter: { label: 'Reports', icon: 'chart-box-outline' },
  Money: { label: 'Money', icon: 'wallet-outline' },
  Chat: { label: 'Assistant', icon: 'message-text-outline' },
  Profile: { label: 'Profile', icon: 'account-outline' },
};

function Dock({
  state,
  navigation,
}: import('@react-navigation/bottom-tabs').BottomTabBarProps) {
  const { theme } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [typing, setTyping] = React.useState(false);
  React.useEffect(() => {
    const open = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const close = Keyboard.addListener('keyboardDidHide', () =>
      setTyping(false),
    );
    return () => {
      open.remove();
      close.remove();
    };
  }, []);
  if (typing) return null;
  return (
    <View
      style={{
        backgroundColor: theme.bg,
        paddingBottom: bottom + 8,
        paddingHorizontal: 8,
        paddingTop: 8,
      }}
    >
      <View style={styles.dock}>
        {state.routes.map((route, index) => {
          const active = state.index === index;
          const item = tabs[route.name as RootTabName];
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
              key={route.key}
              style={({ pressed }) => [
                styles.tab,
                active && styles.selected,
                pressed && { opacity: 0.7 },
              ]}
              onLongPress={() =>
                navigation.emit({ type: 'tabLongPress', target: route.key })
              }
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!active && !event.defaultPrevented)
                  navigation.navigate(route.name);
              }}
            >
              <Icon
                name={item.icon}
                size={22}
                color={active ? '#FFE1A4' : '#C1CCDA'}
              />
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label,active && {color:'#FFE1A4',fontWeight:'700'}]}>
                {route.name==='Chat'?'Chat':item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
type RootTabName = keyof RootTabParamList;
const styles = StyleSheet.create({
  dock: {
    backgroundColor: '#10243A',
    borderRadius: 24,
    padding: 4,
    flexDirection: 'row',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 20,
  },
  selected: { backgroundColor: '#283E54' },
  label: {
    color: '#C1CCDA',
    fontWeight: '500',
    fontSize: TypeSize.caption,
    flexShrink: 1,
  },
});

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={props => <Dock {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Filter" component={FilterScreen} />
      <Tab.Screen name="Money" component={MoneyScreen} />
      <Tab.Screen name="Chat" component={ChatScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// Financial state belongs to this authenticated stack entry only.
const AccountTabs = () => (
  <TransactionProvider>
    <LedgerProvider>
      <NotificationProvider><MainTabs /></NotificationProvider>
    </LedgerProvider>
  </TransactionProvider>
);

const AppNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen
          name="Onboarding"
          component={TranSactlyOnboardingScreen}
        />
        <Stack.Screen name="Splash" component={SplashScreen} />

        <Stack.Screen name="Login" component={LoginScreen} />

        <Stack.Screen name="MainTabs" component={AccountTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
