import { ReactNode } from 'react';
import { Modal, Pressable, Text, TextInput, View, ViewStyle, StyleProp, TextStyle, type TextInputProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../stores/ui';
import type { NutriGrade } from '../api/types';
import { macroShares } from '../lib/recipe';

// Heroicons v2 outline (24×24)
export const ICONS = {
  home: 'm2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
  search: 'm21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z',
  calendar: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5',
  cart: 'M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z',
  user: 'M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z',
  bookmark: 'M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z',
  moon: 'M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z',
  sun: 'M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z',
  x: 'M6 18 18 6M6 6l12 12',
  chevronDown: 'm19.5 8.25-7.5 7.5-7.5-7.5',
  chevronRight: 'm8.25 4.5 7.5 7.5-7.5 7.5',
  plus: 'M12 4.5v15m7.5-7.5h-15',
  check: 'm4.5 12.75 6 6 9-13.5',
  copy: 'M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75',
  heart: 'M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z',
  star: 'M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.558l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.563.563 0 0 0-.586 0l-4.725 2.885a.562.562 0 0 1-.84-.61l1.285-5.385a.563.563 0 0 0-.182-.558l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345l2.125-5.11Z',
  ellipsis: 'M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm6 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm6 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z',
  minus: 'M19.5 12h-15',
  camera: 'M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316ZM16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z',
  photo: 'm2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z',
  shield: 'M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z',
  trash: 'm14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0',
  settings: 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color, stroke = 1.8, fill }: { name: IconName; size?: number; color: string; stroke?: number; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill ?? 'none'} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
    </Svg>
  );
}

export const useCardShadow = () => {
  const t = useTheme();
  return { boxShadow: t.dark ? '0 4px 24px rgba(0,0,0,.45)' : '0 4px 24px rgba(30,20,10,.10), 0 1px 4px rgba(30,20,10,.06)' } as ViewStyle;
};

export const font = {
  m6: 'Montserrat_600SemiBold', m7: 'Montserrat_700Bold', m8: 'Montserrat_800ExtraBold', m9: 'Montserrat_900Black',
  i4: 'Inter_400Regular', i5: 'Inter_500Medium', i6: 'Inter_600SemiBold', i7: 'Inter_700Bold',
} as const;

export function Txt({ f = 'i4', size = 14, color, style, children, lines }: { f?: keyof typeof font; size?: number; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  const t = useTheme();
  return <Text numberOfLines={lines} style={[{ fontFamily: font[f], fontSize: size, color: color ?? t.text }, style]}>{children}</Text>;
}

export function Eyebrow({ children, color, style }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Txt f="m7" size={11} color={color ?? t.text3} style={[{ letterSpacing: 1.8, textTransform: 'uppercase' }, style]}>{children}</Txt>;
}

export function H1({ children, size = 28 }: { children: ReactNode; size?: number }) {
  return <Txt f="m9" size={size} style={{ letterSpacing: -size * 0.03, lineHeight: size * 1.15 }}>{children}</Txt>;
}

export function PrimaryButton({ label, onPress, height = 52, style, disabled }: { label: string; onPress: () => void; height?: number; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [{ height, borderRadius: 14, boxShadow: '0 6px 24px rgba(255,107,53,.35)', opacity: disabled ? 0.6 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      <LinearGradient colors={[palette.ember, palette.emberLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
        <Txt f="m7" size={15} color="#fff">{label}</Txt>
      </LinearGradient>
    </Pressable>
  );
}

export function Avatar({ name, url, size = 34, border }: { name: string; url?: string | null; size?: number; border?: string }) {
  const ring = border ? { borderWidth: 4, borderColor: border } : null;
  if (url) return <Image source={url} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: palette.imageBase }, ring]} />;
  return (
    <LinearGradient colors={[palette.ember, palette.emberLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, ring]}>
      <Txt f="m8" size={size * 0.36} color="#fff">{name}</Txt>
    </LinearGradient>
  );
}

export function NutriBadge({ grade, style }: { grade?: NutriGrade; style?: StyleProp<ViewStyle> }) {
  if (!grade) return null;
  const c = palette.nutriscore[grade];
  return (
    <View style={[{ backgroundColor: c.bg, borderRadius: 7, paddingVertical: 3, paddingHorizontal: 7, alignSelf: 'flex-start' }, style]}>
      <Txt f="m8" size={11} color={c.fg}>{grade}</Txt>
    </View>
  );
}

export function Pill({ label, bg, color }: { label: string; bg: string; color: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 }}>
      <Txt f="i7" size={10} color={color}>{label}</Txt>
    </View>
  );
}

/** kcal + protein pills, `onImage` for the glass variant over photos. */
export function MacroPills({ kcal, p, onImage }: { kcal: number; p: number; onImage?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <Pill label={`${kcal} kcal`} bg={onImage ? 'rgba(255,255,255,.18)' : t.bg2} color={onImage ? '#fff' : t.text2} />
      <Pill label={`${p}g P`} bg="rgba(78,205,196,.22)" color={onImage ? '#d6fffb' : t.dark ? '#d6fffb' : '#1d7a74'} />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityState={{ selected: active }} style={{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, backgroundColor: active ? palette.ember : t.surface, borderWidth: 1, borderColor: active ? palette.ember : t.border }}>
      <Txt f="i6" size={13} color={active ? '#fff' : t.text2}>{label}</Txt>
    </Pressable>
  );
}

export function Field({ label, hint, style, ...input }: TextInputProps & { label: string; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.6, textTransform: 'uppercase' }}>{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.text3}
        style={[{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, paddingHorizontal: 14, paddingVertical: 12, color: t.text, fontFamily: font.i5, fontSize: 15 }, style]} {...input} />
      {hint ? <Txt size={12} color={t.text3}>{hint}</Txt> : null}
    </View>
  );
}

export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <RoundButton label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}>
        <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevronRight" size={19} color={t.text} /></View>
      </RoundButton>
      <Txt f="m8" size={24} style={{ flex: 1 }} lines={1}>{title}</Txt>
      {right}
    </View>
  );
}

export function RoundButton({ onPress, children, size = 40, style, label }: { onPress: () => void; children: ReactNode; size?: number; style?: StyleProp<ViewStyle>; label: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={6} style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }, style]}>
      {children}
    </Pressable>
  );
}

/** Bottom sheet (radius 32 top). */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,9,7,.45)' }} />
        <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10, paddingBottom: insets.bottom + 16, maxHeight: '85%', boxShadow: '0 -12px 60px rgba(20,10,0,.3)' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.border, marginBottom: 14 }} />
          {title ? <Txt f="m8" size={19} style={{ paddingHorizontal: 22, marginBottom: 12 }}>{title}</Txt> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function ToastHost() {
  const msg = useToast((s) => s.msg);
  if (!msg) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 110, alignItems: 'center' }}>
      <View style={{ backgroundColor: '#14181E', borderRadius: 999, paddingVertical: 11, paddingHorizontal: 18, boxShadow: '0 8px 30px rgba(0,0,0,.25)' }}>
        <Txt f="i6" size={13} color="#fff">{msg}</Txt>
      </View>
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, borderRadius: 24, padding: 26, alignItems: 'center', gap: 8 }}>
      <Txt f="m8" size={17}>{title}</Txt>
      <Txt size={14} color={t.text2} style={{ textAlign: 'center' }}>{body}</Txt>
      {action}
    </View>
  );
}

/** Protein/carbs/fat share of calories. */
export function StackedBar({ p, c, f, width = 120, height = 8 }: { p: number; c: number; f: number; width?: number | `${number}%`; height?: number }) {
  const s = macroShares(p, c, f);
  return (
    <View style={{ width, height, borderRadius: height / 2, overflow: 'hidden', flexDirection: 'row', gap: 2 }}>
      <View style={{ flex: s.p, backgroundColor: palette.protein }} />
      <View style={{ flex: s.c, backgroundColor: palette.carbs }} />
      <View style={{ flex: s.f, backgroundColor: palette.fat }} />
    </View>
  );
}


/** Dark frosted circle/pill. Blur and tint are background layers so children stay crisp (expo-blur web overrides bg). */
export function Glass({ children, bg = 'rgba(0,0,0,.35)', style }: { children: ReactNode; bg?: string; style?: StyleProp<ViewStyle> }) {
  const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
  return (
    <View style={[{ overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      <BlurView intensity={24} tint="dark" style={fill} />
      <View style={[fill, { backgroundColor: bg }]} />
      {/* View wrapper: on web, absolute layers paint over static children (svg) */}
      <View>{children}</View>
    </View>
  );
}
