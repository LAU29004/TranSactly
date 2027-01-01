import { TypeSize } from './scale';
import { StatusBarStyle, TextStyle } from 'react-native';

export interface ThemeColors {
  bg: string;
  bgSurface: string;
  bgCard: string;
  bgElevated: string;
  bgInput: string;
  bgGlass: string;
  bgGlassHeavy: string;
  cardGradStart: string;
  cardGradEnd: string;
  heroGradStart: string;
  heroGradEnd: string;
  goldGradStart: string;
  goldGradEnd: string;
  cardBorderHighlight: string;
  border: string;
  borderLight: string;
  borderActive: string;
  borderGold: string;
  borderGreen: string;

  // Brand accent (aliases of gold, preferred in new code)
  accent: string;
  accentMuted: string;
  accentBorder: string;

  gold: string;
  goldLight: string;
  goldDark: string;
  goldMuted: string;
  goldBorder: string;

  credit: string;
  creditBg: string;
  creditText: string;
  success: string;
  successMuted: string;
  debit: string;
  debitBg: string;
  debitText: string;
  danger: string;
  dangerMuted: string;
  warning: string;
  warningBg: string;
  info: string;
  infoMuted: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDisabled: string;
  textInverse: string;
  textGold: string;
  textGreen: string;
  tabBar: string;
  tabBarActive: string;
  tabBarInactive: string;
  tabBg: string;
  tabActive: string;
  tabInactive: string;
  barEarnings: string;
  barSpending: string;
  chartGrid: string;

  // Hero card
  heroBg: string;
  heroText: string;
  heroTextMuted: string;
  heroTrack: string;
  heroPill: string;
  heroSaved: string;
  heroWarn: string;
  heroAlert: string;

  statusBarStyle: StatusBarStyle;
}

export const DarkColors: ThemeColors = {
  // Surfaces: even steps of lightness
  bg:            '#0E1724',
  bgSurface:     '#0E1929',
  bgCard:        '#182639',
  bgElevated:    '#1D3048',
  bgInput:       '#101C2E',
  bgGlass:       'rgba(22,37,57,0.83)',
  bgGlassHeavy:  'rgba(16, 23, 37, 0.88)',

  // Gradients
  cardGradStart: '#192B42',
  cardGradEnd:   '#101D30',
  heroGradStart: '#FFEDCB',
  heroGradEnd:   '#E5B979',
  goldGradStart: '#FFE6BA',
  goldGradEnd:   '#B78342',
  cardBorderHighlight: 'rgba(255, 255, 255, 0.08)',

  // Borders
  border:        '#283950',
  borderLight:   '#203147',
  borderActive:  '#F1CC91',
  borderGold:    'rgba(241, 204, 145, 0.30)',
  borderGreen:   'rgba(52, 199, 142, 0.30)',

  // Accent
  accent:        '#F1CC91',
  accentMuted:   'rgba(241, 204, 145, 0.12)',
  accentBorder:  'rgba(241, 204, 145, 0.28)',

  // Gold ramp
  gold:          '#F1CC91',
  goldLight:     '#FFE6BA',
  goldDark:      '#B78342',
  goldMuted:     'rgba(241, 204, 145, 0.12)',
  goldBorder:    'rgba(241, 204, 145, 0.28)',

  // Money in
  credit:        '#65DAB6',
  creditBg:      'rgba(52, 199, 142, 0.12)',
  creditText:    '#65DAB6',
  success:       '#65DAB6',
  successMuted:  'rgba(52, 199, 142, 0.12)',

  // Money out
  debit:         '#FF98A2',
  debitBg:       'rgba(242, 103, 122, 0.12)',
  debitText:     '#FF98A2',
  danger:        '#FF98A2',
  dangerMuted:   'rgba(242, 103, 122, 0.30)',

  warning:       '#F5B544',
  warningBg:     'rgba(245, 181, 68, 0.12)',
  info:          '#5BB8F5',
  infoMuted:     'rgba(91, 184, 245, 0.12)',

  // Text: warm off-white pairs with the gold
  textPrimary:   '#FAF8F3',
  textSecondary: '#BDCBDE',
  textMuted:     '#99ACC4',
  textDisabled:  '#38445A',
  textInverse:   '#14100A',
  textGold:      '#F1CC91',
  textGreen:     '#65DAB6',

  // Tab bar
  tabBar:        '#101C2D',
  tabBarActive:  '#F1CC91',
  tabBarInactive:'#99ACC4',
  tabBg:         '#101C2D',
  tabActive:     '#F1CC91',
  tabInactive:   '#99ACC4',

  // Charts
  barEarnings:   '#65DAB6',
  barSpending:   '#F1CC91',
  chartGrid:     'rgba(31, 42, 61, 0.55)',

  // Hero: gold card, obsidian text
  heroBg:        '#F1CF99',
  heroText:      '#152134',
  heroTextMuted: 'rgba(23, 18, 10, 0.66)',
  heroTrack:     'rgba(23, 18, 10, 0.16)',
  heroPill:      'rgba(23, 18, 10, 0.10)',
  heroSaved:     '#0B5D3F',
  heroWarn:      '#7A4B00',
  heroAlert:     '#8A1C2B',

  statusBarStyle: 'light-content',
};

export const LightColors: ThemeColors = {
  // Surfaces: pearl blue
  bg:            '#F6F6F3',
  bgSurface:     '#FFFFFF',
  bgCard:        '#FFFFFF',
  bgElevated:    '#EFF2F5',
  bgInput:       '#F1F3F6',
  bgGlass:       'rgba(255,255,255,0.93)',
  bgGlassHeavy:  'rgba(255, 255, 255, 0.92)',

  // Gradients
  cardGradStart: '#FFFFFF',
  cardGradEnd:   '#F5F8FC',
  heroGradStart: '#FFE9AF',
  heroGradEnd:   '#F0C175',
  goldGradStart: '#D2AC4F',
  goldGradEnd:   '#88581A',
  cardBorderHighlight: 'rgba(255, 255, 255, 0.95)',

  // Borders
  border:        '#D2DDE9',
  borderLight:   '#E6EDF5',
  borderActive:  '#825717',
  borderGold:    'rgba(129, 85, 19, 0.28)',
  borderGreen:   'rgba(11, 138, 94, 0.28)',

  // Accent (darkened so gold text is readable on white)
  accent:        '#825717',
  accentMuted:   'rgba(129, 85, 19, 0.10)',
  accentBorder:  'rgba(129, 85, 19, 0.26)',

  // Gold ramp
  gold:          '#825717',
  goldLight:     '#825717',
  goldDark:      '#6B4E0B',
  goldMuted:     'rgba(129, 85, 19, 0.10)',
  goldBorder:    'rgba(129, 85, 19, 0.26)',

  // Money in
  credit:        '#087352',
  creditBg:      'rgba(11, 138, 94, 0.10)',
  creditText:    '#087352',
  success:       '#087352',
  successMuted:  'rgba(11, 138, 94, 0.10)',

  // Money out
  debit:         '#AE2543',
  debitBg:       'rgba(208, 54, 79, 0.09)',
  debitText:     '#AE2543',
  danger:        '#AE2543',
  dangerMuted:   'rgba(208, 54, 79, 0.26)',

  warning:       '#84520F',
  warningBg:     'rgba(183, 121, 31, 0.10)',
  info:          '#175F9C',
  infoMuted:     'rgba(26, 120, 194, 0.10)',

  // Text
  textPrimary:   '#142940',
  textSecondary: '#405672',
  textMuted:     '#4D617A',
  textDisabled:  '#586A7F',
  textInverse:   '#FFFFFF',
  textGold:      '#825717',
  textGreen:     '#087352',

  // Tab bar
  tabBar:        '#FFFFFF',
  tabBarActive:  '#825717',
  tabBarInactive:'#586D85',
  tabBg:         '#FFFFFF',
  tabActive:     '#825717',
  tabInactive:   '#586D85',

  // Charts
  barEarnings:   '#087352',
  barSpending:   '#825717',
  chartGrid:     'rgba(231, 226, 212, 0.9)',

  // Champagne spending summary
  heroBg: '#F9D893',
  heroText: '#10263E',
  heroTextMuted: '#435067',
  heroTrack: 'rgba(23, 40, 60, 0.15)',
  heroPill: 'rgba(255, 255, 255, 0.42)',
  heroSaved: '#006047',
  heroWarn: '#764309',
  heroAlert: '#A32239',

  statusBarStyle: 'dark-content',
};

export const Colors = DarkColors;

export const Space = {
  xxs: 4,
  xs:  4,
  sm:  8,
  md:  16,
  lg:  16,
  xl:  24,
  xxl: 24,
  s32: 32,
  s40: 40,
  s48: 48,
} as const;

// Radius follows hierarchy: big surfaces round more than small controls
export const Radius = {
  xs:   4,
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  xxl:  32,
  full: 9999,
} as const;

// Mutable array type: `as const` would make it readonly, which RN's TextStyle rejects
const TABULAR = ['tabular-nums'] as NonNullable<TextStyle['fontVariant']>;

// Sentence case throughout: labels are not forced to uppercase.
export const Font = {
  // Displays
  displayXL: { fontSize: TypeSize.display, fontWeight: '800' as const, letterSpacing: -1.2, lineHeight: 40 },
  displayL:  { fontSize: TypeSize.display, fontWeight: '700' as const, letterSpacing: -0.8, lineHeight: 40 },
  displayM:  { fontSize: TypeSize.heading, fontWeight: '700' as const, letterSpacing: -0.4, lineHeight: 28 },
  displayS:  { fontSize: TypeSize.heading, fontWeight: '600' as const, letterSpacing: -0.2, lineHeight: 24 },

  // Body
  bodyL:     { fontSize: TypeSize.body, fontWeight: '400' as const, lineHeight: 24 },
  bodyM:     { fontSize: TypeSize.body, fontWeight: '400' as const, lineHeight: 24 },
  bodyS:     { fontSize: TypeSize.caption, fontWeight: '400' as const, lineHeight: 16 },

  // Labels
  labelL:    { fontSize: TypeSize.body, fontWeight: '600' as const },
  labelM:    { fontSize: TypeSize.caption, fontWeight: '600' as const },
  labelS:    { fontSize: TypeSize.caption, fontWeight: '600' as const },
  caption:   { fontSize: TypeSize.caption, fontWeight: '500' as const, lineHeight: 16 },

  // Financial figures (tabular digits so numbers do not jitter)
  numXL:     { fontSize: TypeSize.display, fontWeight: '700' as const, letterSpacing: -1.2, lineHeight: 40, fontVariant: TABULAR },
  numL:      { fontSize: TypeSize.display, fontWeight: '700' as const, letterSpacing: -0.8, lineHeight: 40, fontVariant: TABULAR },
  numM:      { fontSize: TypeSize.heading, fontWeight: '700' as const, letterSpacing: -0.4, lineHeight: 24, fontVariant: TABULAR },
  numS:      { fontSize: TypeSize.body, fontWeight: '600' as const, letterSpacing: -0.2, lineHeight: 24, fontVariant: TABULAR },

  tabular:   { fontVariant: TABULAR },
} as const;

export const Shadow = {
  xs: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.12, shadowRadius: 3, elevation: 1 },
  sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.16, shadowRadius: 6, elevation: 3 },
  md: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.20, shadowRadius: 14, elevation: 6 },
  lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.26, shadowRadius: 24, elevation: 10 },
  // Warm, soft lift for light-mode surfaces
  soft: { shadowColor: '#1A1408', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.10, shadowRadius: 18, elevation: 4 },
  // Champagne glow, used under the hero card in dark mode
  gold: { shadowColor: '#F1CC91', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 18, elevation: 6 },
} as const;
