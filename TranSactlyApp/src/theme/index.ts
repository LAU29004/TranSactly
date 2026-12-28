// ─── Centfluence / TranSactly Design Tokens ─────────────────────────────────
// Identity: obsidian + champagne gold, kept from the original theme.
// What changed is the shades:
//   • Gold is a real ramp (goldLight → gold → goldDark) instead of one flat value.
//   • Light-mode gold is darkened so gold text passes contrast on white.
//   • Surfaces step up evenly (bg → bgSurface → bgCard → bgElevated).
//   • Muted text is lifted so captions stay readable on dark surfaces.
//   • Light mode uses a warm paper background instead of cool grey.
//
// Where gold is used: the brand accent, the active state, and the hero card.
// Green is only money in. Rose is only money out and alerts.
//
// Hero card: gold card with obsidian text in dark mode, obsidian card with
// cream text in light mode. It is the one bold element on the Home screen.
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
  bg:            '#080C14',
  bgSurface:     '#0E1420',
  bgCard:        '#101725',
  bgElevated:    '#182134',
  bgInput:       '#0B111C',
  bgGlass:       'rgba(255, 255, 255, 0.04)',
  bgGlassHeavy:  'rgba(16, 23, 37, 0.88)',

  // Gradients
  cardGradStart: '#141D30',
  cardGradEnd:   '#0C1220',
  heroGradStart: '#E3C77F',
  heroGradEnd:   '#B8943F',
  goldGradStart: '#EBD59A',
  goldGradEnd:   '#A8883A',
  cardBorderHighlight: 'rgba(255, 255, 255, 0.08)',

  // Borders
  border:        '#1F2A3D',
  borderLight:   '#182235',
  borderActive:  '#D6B25E',
  borderGold:    'rgba(214, 178, 94, 0.30)',
  borderGreen:   'rgba(52, 199, 142, 0.30)',

  // Accent
  accent:        '#D6B25E',
  accentMuted:   'rgba(214, 178, 94, 0.12)',
  accentBorder:  'rgba(214, 178, 94, 0.28)',

  // Gold ramp
  gold:          '#D6B25E',
  goldLight:     '#EBD59A',
  goldDark:      '#A8883A',
  goldMuted:     'rgba(214, 178, 94, 0.12)',
  goldBorder:    'rgba(214, 178, 94, 0.28)',

  // Money in
  credit:        '#34C78E',
  creditBg:      'rgba(52, 199, 142, 0.12)',
  creditText:    '#34C78E',
  success:       '#34C78E',
  successMuted:  'rgba(52, 199, 142, 0.12)',

  // Money out
  debit:         '#F2677A',
  debitBg:       'rgba(242, 103, 122, 0.12)',
  debitText:     '#F2677A',
  danger:        '#F2677A',
  dangerMuted:   'rgba(242, 103, 122, 0.30)',

  warning:       '#F5B544',
  warningBg:     'rgba(245, 181, 68, 0.12)',
  info:          '#5BB8F5',
  infoMuted:     'rgba(91, 184, 245, 0.12)',

  // Text: warm off-white pairs with the gold
  textPrimary:   '#F4F1E8',
  textSecondary: '#A3ADBF',
  textMuted:     '#7C889E',
  textDisabled:  '#38445A',
  textInverse:   '#14100A',
  textGold:      '#D6B25E',
  textGreen:     '#34C78E',

  // Tab bar
  tabBar:        '#0A0F19',
  tabBarActive:  '#D6B25E',
  tabBarInactive:'#7C889E',
  tabBg:         '#0A0F19',
  tabActive:     '#D6B25E',
  tabInactive:   '#7C889E',

  // Charts
  barEarnings:   '#34C78E',
  barSpending:   '#D6B25E',
  chartGrid:     'rgba(31, 42, 61, 0.55)',

  // Hero: gold card, obsidian text
  heroBg:        '#D9B863',
  heroText:      '#17120A',
  heroTextMuted: 'rgba(23, 18, 10, 0.66)',
  heroTrack:     'rgba(23, 18, 10, 0.16)',
  heroPill:      'rgba(23, 18, 10, 0.10)',
  heroSaved:     '#0B5D3F',
  heroWarn:      '#7A4B00',
  heroAlert:     '#8A1C2B',

  statusBarStyle: 'light-content',
};

export const LightColors: ThemeColors = {
  // Surfaces: warm paper
  bg:            '#F6F4EE',
  bgSurface:     '#FFFFFF',
  bgCard:        '#FFFFFF',
  bgElevated:    '#FBFAF6',
  bgInput:       '#EFECE3',
  bgGlass:       'rgba(0, 0, 0, 0.02)',
  bgGlassHeavy:  'rgba(255, 255, 255, 0.92)',

  // Gradients
  cardGradStart: '#FFFFFF',
  cardGradEnd:   '#FAF8F2',
  heroGradStart: '#1B2138',
  heroGradEnd:   '#12172A',
  goldGradStart: '#D2AC4F',
  goldGradEnd:   '#8C6710',
  cardBorderHighlight: 'rgba(255, 255, 255, 0.95)',

  // Borders
  border:        '#E7E2D4',
  borderLight:   '#EFEBDF',
  borderActive:  '#8C6710',
  borderGold:    'rgba(140, 103, 16, 0.28)',
  borderGreen:   'rgba(11, 138, 94, 0.28)',

  // Accent (darkened so gold text is readable on white)
  accent:        '#8C6710',
  accentMuted:   'rgba(140, 103, 16, 0.10)',
  accentBorder:  'rgba(140, 103, 16, 0.26)',

  // Gold ramp
  gold:          '#8C6710',
  goldLight:     '#B58A1E',
  goldDark:      '#6B4E0B',
  goldMuted:     'rgba(140, 103, 16, 0.10)',
  goldBorder:    'rgba(140, 103, 16, 0.26)',

  // Money in
  credit:        '#0B8A5E',
  creditBg:      'rgba(11, 138, 94, 0.10)',
  creditText:    '#0B8A5E',
  success:       '#0B8A5E',
  successMuted:  'rgba(11, 138, 94, 0.10)',

  // Money out
  debit:         '#D0364F',
  debitBg:       'rgba(208, 54, 79, 0.09)',
  debitText:     '#D0364F',
  danger:        '#D0364F',
  dangerMuted:   'rgba(208, 54, 79, 0.26)',

  warning:       '#B7791F',
  warningBg:     'rgba(183, 121, 31, 0.10)',
  info:          '#1A78C2',
  infoMuted:     'rgba(26, 120, 194, 0.10)',

  // Text
  textPrimary:   '#18150D',
  textSecondary: '#524C3D',
  textMuted:     '#857E6C',
  textDisabled:  '#CFC9B8',
  textInverse:   '#FFFFFF',
  textGold:      '#8C6710',
  textGreen:     '#0B8A5E',

  // Tab bar
  tabBar:        '#FFFFFF',
  tabBarActive:  '#8C6710',
  tabBarInactive:'#857E6C',
  tabBg:         '#FFFFFF',
  tabActive:     '#8C6710',
  tabInactive:   '#857E6C',

  // Charts
  barEarnings:   '#0B8A5E',
  barSpending:   '#8C6710',
  chartGrid:     'rgba(231, 226, 212, 0.9)',

  // Hero: obsidian card, cream text
  heroBg:        '#12172A',
  heroText:      '#F8F3E3',
  heroTextMuted: 'rgba(248, 243, 227, 0.68)',
  heroTrack:     'rgba(248, 243, 227, 0.16)',
  heroPill:      'rgba(248, 243, 227, 0.10)',
  heroSaved:     '#5EE9B5',
  heroWarn:      '#FFC857',
  heroAlert:     '#FF8A80',

  statusBarStyle: 'dark-content',
};

export const Colors = DarkColors;

export const Space = {
  xxs: 2,
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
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
  xl:   22,
  xxl:  28,
  full: 9999,
} as const;

// Mutable array type: `as const` would make it readonly, which RN's TextStyle rejects
const TABULAR = ['tabular-nums'] as NonNullable<TextStyle['fontVariant']>;

// Sentence case throughout: labels are not forced to uppercase.
export const Font = {
  // Displays
  displayXL: { fontSize: 36, fontWeight: '800' as const, letterSpacing: -1.2, lineHeight: 44 },
  displayL:  { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.8, lineHeight: 34 },
  displayM:  { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.4, lineHeight: 28 },
  displayS:  { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2, lineHeight: 23 },

  // Body
  bodyL:     { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  bodyM:     { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyS:     { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },

  // Labels
  labelL:    { fontSize: 13, fontWeight: '600' as const },
  labelM:    { fontSize: 12, fontWeight: '600' as const },
  labelS:    { fontSize: 11, fontWeight: '600' as const },
  caption:   { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },

  // Financial figures (tabular digits so numbers do not jitter)
  numXL:     { fontSize: 38, fontWeight: '700' as const, letterSpacing: -1.2, lineHeight: 46, fontVariant: TABULAR },
  numL:      { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.8, lineHeight: 34, fontVariant: TABULAR },
  numM:      { fontSize: 19, fontWeight: '700' as const, letterSpacing: -0.4, lineHeight: 25, fontVariant: TABULAR },
  numS:      { fontSize: 14, fontWeight: '600' as const, letterSpacing: -0.2, lineHeight: 18, fontVariant: TABULAR },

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
  gold: { shadowColor: '#D6B25E', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 18, elevation: 6 },
} as const;