import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

// Keep both light sources stationary while the translucent cards scroll.
function AmbientLight({ light = false }: { light?: boolean }) {
  const { isDark } = useTheme();
  const dark = isDark && !light;
  const warm = dark ? '#CD9955' : '#F2CB82';
  const cool = dark ? '#416C9B' : '#A7C7ED';
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 400 800"
      >
        <Defs>
          <RadialGradient id="warm" cx="90%" cy="7%" rx="76%" ry="43%">
            <Stop
              offset="0"
              stopColor={warm}
              stopOpacity={dark ? 0.14 : 0.23}
            />
            <Stop offset="1" stopColor={warm} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="cool" cx="0%" cy="56%" rx="90%" ry="55%">
            <Stop offset="0" stopColor={cool} stopOpacity={0.16} />
            <Stop offset="1" stopColor={cool} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="400" height="800" fill="url(#warm)" />
        <Rect width="400" height="800" fill="url(#cool)" />
      </Svg>
    </View>
  );
}

export default React.memo(AmbientLight);
