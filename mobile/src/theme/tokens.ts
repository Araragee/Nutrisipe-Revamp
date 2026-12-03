// Sizzl design tokens — lifted from frontend/src/assets/styles.css + DESIGN.md + the mobile mockup.
// oklch values converted to hex (sRGB) for React Native.

export const palette = {
  ember: '#FF6B35',
  emberLight: '#FF8C42',
  emberDeep: '#E8531F',
  emberSoft: 'rgba(255,107,53,0.10)',
  emberSoftDark: 'rgba(255,107,53,0.16)',
  emberGlow: 'rgba(255,107,53,0.35)',
  danger: '#e63e11',
  landingBg: '#0c0907',
  landingGlow: '#2a1508',
  imageBase: '#1a1410',
  protein: '#4ECDC4',
  carbs: '#FFE66D',
  fat: '#FF6B8A',
  nutriscore: {
    A: { bg: '#008b4c', fg: '#ffffff' },
    B: { bg: '#85bb2f', fg: '#ffffff' },
    C: { bg: '#fecb02', fg: '#3a2a00' },
    D: { bg: '#ee8100', fg: '#ffffff' },
    E: { bg: '#e63e11', fg: '#ffffff' },
  },
} as const;

export const themes = {
  light: {
    dark: false,
    bg: '#FEF9F5',        // oklch(98.5% 0.008 60)
    bg2: '#F6EDE4',       // oklch(96% 0.010 55)
    surface: '#FFFFFF',
    border: '#EAE4DE',    // oklch(91% 0.007 65)
    text: '#14181E',      // oklch(18% 0.012 240)
    text2: '#5A6068',     // oklch(45% 0.010 240)
    text3: '#8A8F96',     // oklch(60% 0.008 240)
    glass: 'rgba(255,255,255,0.80)',
    soft: palette.emberSoft as string,
    shadow: { color: '#1E140A', opacity: 0.10, radius: 12, offsetY: 4 },
  },
  dark: {
    dark: true,
    bg: '#0E1018',        // oklch(11% 0.010 240)
    bg2: '#171A2A',       // oklch(17% 0.014 240)
    surface: '#171A2A',
    border: '#2A2E38',    // oklch(27% 0.012 240)
    text: '#F7F5F2',      // oklch(97% 0.004 60)
    text2: '#BBB7B2',     // oklch(75% 0.008 60)
    text3: '#8B9099',     // oklch(62% 0.008 240)
    glass: 'rgba(26,24,32,0.82)',
    soft: palette.emberSoftDark as string,
    shadow: { color: '#000000', opacity: 0.45, radius: 12, offsetY: 4 },
  },
};

export type Theme = typeof themes.light;

export const radius = { chip: 999, btn: 14, input: 16, tile: 20, card: 22, panel: 24, sheet: 32, dialog: 28, nav: 26, phoneCard: 20 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

// Fonts: load Montserrat 600/700/800/900 and Inter 400/500/600/700 with expo-font / @expo-google-fonts.
export const type = {
  display: { fontFamily: 'Montserrat_900Black', fontSize: 40, lineHeight: 40, letterSpacing: -1.2 },
  h1: { fontFamily: 'Montserrat_900Black', fontSize: 28, lineHeight: 31, letterSpacing: -0.84 },
  h2: { fontFamily: 'Montserrat_800ExtraBold', fontSize: 26, lineHeight: 30, letterSpacing: -0.5 },
  title: { fontFamily: 'Montserrat_800ExtraBold', fontSize: 18 },
  cardTitle: { fontFamily: 'Montserrat_700Bold', fontSize: 14, lineHeight: 17.5 },
  button: { fontFamily: 'Montserrat_700Bold', fontSize: 15 },
  label: { fontFamily: 'Montserrat_700Bold', fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase' as const },
  body: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 24 },
  bodySm: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21 },
  meta: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  chip: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  pill: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  wordmark: { fontFamily: 'Montserrat_900Black', letterSpacing: -0.7 },
} as const;

export const motion = {
  spring: { damping: 14, stiffness: 180, mass: 0.8 },        // ≈ cubic-bezier(0.34,1.2,0.64,1)
  sheet: { duration: 550, easing: [0.32, 0.72, 0, 1] },        // bottom sheets
  tiltMaxDeg: 12,
  splashMs: 1600,
} as const;
