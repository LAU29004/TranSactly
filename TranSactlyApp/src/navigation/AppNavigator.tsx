import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TransactionProvider } from '../context/TransactionContext';
import {LedgerProvider} from '../context/LedgerContext';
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
  Money: {label:'Money',icon:'wallet-outline'},
  Chat: { label: 'Assistant', icon: 'message-text-outline' },
  Profile: { label: 'Profile', icon: 'account-outline' },
};

function TabIcon({ focused, icon }: { focused: boolean; icon: string }) {
  const { theme } = useTheme();
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    const motion = Animated.timing(progress, {
      toValue: focused ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [focused, progress]);
  return (
    <View style={styles.tab}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: 18,
            backgroundColor: theme.accentMuted,
            opacity: progress,
            transform: [
              {
                scaleX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.65, 1],
                }),
              },
            ],
          },
        ]}
      />
      <Icon
        name={icon}
        size={23}
        color={focused ? theme.tabActive : theme.tabInactive}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  tab: {
    width: 58,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12, fontWeight: '600' },
});

function MainTabs() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 72 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
          backgroundColor: theme.tabBg,
          borderTopColor: theme.borderLight,
          elevation: 0,
        },
        tabBarLabelPosition: 'below-icon',
        tabBarLabel: tabs[route.name].label,
        tabBarLabelStyle: styles.label,
        tabBarIconStyle: { width: 58, height: 32 },
        tabBarActiveTintColor: theme.tabActive,
        tabBarInactiveTintColor: theme.tabInactive,
        tabBarIcon: ({ focused }) => (
          <TabIcon focused={focused} icon={tabs[route.name].icon} />
        ),
      })}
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
    <LedgerProvider><MainTabs /></LedgerProvider>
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
