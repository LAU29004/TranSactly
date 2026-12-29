import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkColors, LightColors, ThemeColors } from '../theme';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextValue {
  theme: ThemeColors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const THEME_STORAGE_KEY = '@transactly_theme_mode';

const ThemeContext = createContext<ThemeContextValue>({
  theme: LightColors,
  isDark: false,
  mode: 'light',
  setMode: async () => {},
  toggleTheme: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName>(
    Appearance.getColorScheme() || 'dark',
  );

  useEffect(() => {
    // Restore saved preference
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then(saved => {
        if (saved === 'dark' || saved === 'light' || saved === 'system') {
          setModeState(saved);
        }
      })
      .catch(() => {});

    // Follow OS appearance changes (only matters when mode === 'system')
    const listener = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => listener.remove();
  }, []);

  const setMode = useCallback(async (newMode: ThemeMode) => {
    setModeState(newMode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newMode);
    } catch (e) {
      // Preference just will not persist; the UI still updates
    }
  }, []);

  const isDark = useMemo(
    () => (mode === 'system' ? systemScheme !== 'light' : mode === 'dark'),
    [mode, systemScheme],
  );

  const toggleTheme = useCallback(
    () => setMode(isDark ? 'light' : 'dark'),
    [isDark, setMode],
  );

  const theme: ThemeColors = useMemo(
    () => (isDark ? DarkColors : LightColors),
    [isDark],
  );

  const value = useMemo(
    () => ({ theme, isDark, mode, setMode, toggleTheme }),
    [theme, isDark, mode, setMode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
