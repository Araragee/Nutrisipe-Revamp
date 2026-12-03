import { Platform, Pressable, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lockup } from '../components/Logo';
import { Glow } from '../components/Glow';
import { PrimaryButton, Txt } from '../components/ui';
import { BowlCanvas } from '../three/BowlCanvas';
import { palette } from '../theme/tokens';
import { useAuth } from '../stores/auth';

const serif = Platform.select({ android: 'serif', default: 'Georgia' });

export default function Landing() {
  const user = useAuth((s) => s.user);
  const insets = useSafeAreaInsets();
  if (user) return <Redirect href="/(tabs)" />;
  const go = (mode: 'login' | 'register') => router.push({ pathname: '/auth', params: { mode } });

  return (
    <View style={{ flex: 1, backgroundColor: palette.landingBg }}>
      <StatusBar style="light" />
      <Glow color={palette.landingGlow} cx={0.5} cy={0.3} r={0.75} />
      <View style={{ paddingTop: Math.max(insets.top, 12) + 14, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Lockup dark />
        <Pressable onPress={() => go('login')} hitSlop={10} accessibilityRole="button">
          <Txt f="i6" size={13} color="rgba(255,255,255,.75)">Sign in</Txt>
        </Pressable>
      </View>

      <View style={{ flex: 1 }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 300, height: 300 }}><Glow color="rgba(255,107,53,.35)" cx={0.5} cy={0.5} r={0.5} /></View>
        </View>
        <BowlCanvas />
      </View>

      <Txt f="m7" size={10} color="rgba(255,255,255,.45)" style={{ textAlign: 'center', letterSpacing: 2 }}>DRAG TO SPIN · TAP AN INGREDIENT</Txt>

      <View style={{ paddingTop: 20, paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 12) + 22 }}>
        <Txt f="m7" size={11} color={palette.emberLight} style={{ letterSpacing: 3.5, marginBottom: 10 }}>FROM PANTRY TO PLATE</Txt>
        <Txt f="m9" size={40} color="#fff" style={{ lineHeight: 42, letterSpacing: -1.2 }}>Cook. Share.</Txt>
        <Txt size={42} color={palette.emberLight} style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: '500', lineHeight: 48 }}>Inspire.</Txt>
        <Txt size={15} color="rgba(255,255,255,.68)" style={{ lineHeight: 23, marginTop: 10 }}>
          Find something good to cook tonight, save it for later, and share your own spin with cooks who get it.
        </Txt>
        <PrimaryButton label="Create free account" onPress={() => go('register')} style={{ marginTop: 22 }} />
        <Pressable onPress={() => go('login')} accessibilityRole="button" style={{ marginTop: 10, height: 52, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', backgroundColor: 'rgba(255,255,255,.05)', alignItems: 'center', justifyContent: 'center' }}>
          <Txt f="i6" size={15} color="#fff">I already have an account</Txt>
        </Pressable>
      </View>
    </View>
  );
}
