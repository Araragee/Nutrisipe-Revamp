import { Redirect, Tabs, router } from 'expo-router';
import { View, Pressable } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';
import { Icon, IconName, Txt } from '../../components/ui';
import { haptic } from '../../lib/haptics';
import { useAuth } from '../../stores/auth';

const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'home', label: 'Discover' },
  explore: { icon: 'search', label: 'Explore' },
  plan: { icon: 'calendar', label: 'Plan' },
  groceries: { icon: 'cart', label: 'Groceries' },
  profile: { icon: 'user', label: 'Profile' },
};

function FloatingTabBar({ state }: any) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12) + 4, borderRadius: 26, boxShadow: '0 12px 40px rgba(30,20,10,.16)' }}>
      <View style={{ height: 66, borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6 }}>
        {/* blur + glass tint as background layers, so the tabs themselves stay crisp */}
        <BlurView intensity={40} tint={t.dark ? 'dark' : 'light'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.glass }} />
        {state.routes.map((r: any, i: number) => {
          const active = state.index === i;
          const color = active ? palette.ember : t.text3;
          const tab = TABS[r.name];
          if (!tab) return null;
          return (
            <Pressable
              key={r.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              onPress={() => { if (!active) haptic.select(); router.navigate(r.name === 'index' ? '/(tabs)' : `/(tabs)/${r.name}` as any); }}
              style={{ alignItems: 'center', gap: 3, paddingVertical: 7, paddingHorizontal: 8, minWidth: 56, borderRadius: 18, backgroundColor: active ? t.soft : 'transparent' }}
            >
              <Icon name={tab.icon} color={color} />
              <Txt f="m7" size={10} color={color}>{tab.label}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const user = useAuth((s) => s.user);
  const t = useTheme();
  if (!user) return <Redirect href="/" />;
  return (
    <Tabs tabBar={(p) => <FloatingTabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="groceries" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
