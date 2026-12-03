import { useEffect } from 'react';
import { LogBox, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold, Montserrat_900Black } from '@expo-google-fonts/montserrat';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { ConfirmProvider } from '../hooks/useConfirm';
import { ToastHost } from '../components/ui';
import { restoreSessionToken, useAuth } from '../stores/auth';
import { useChecks } from '../stores/ui';
import { authApi } from '../api/queries';

SplashScreen.preventAutoHideAsync().catch(() => {});
// ponytail: benign 3D noise. Clock: inside r3f, drop once it switches to THREE.Timer.
// "X extension not supported": expo-gl lacks EXT_color_buffer_float / WEBGL_lose_context etc.; none are needed for our scenes.
LogBox.ignoreLogs(['THREE.Clock: This module has been deprecated', /THREE\.WebGLRenderer: \w+ extension not supported/]);
const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

async function bootstrap() {
  useChecks.getState().load();
  await restoreSessionToken().catch(() => {});
  try { useAuth.getState().setUser(await authApi.me()); } catch { useAuth.getState().setUser(null); }
}

function Shell() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="recipe/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="cook/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      <ToastHost />
    </View>
  );
}

export default function Root() {
  const [loaded] = useFonts({ Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold, Montserrat_900Black, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const ready = useAuth((s) => s.ready);
  useEffect(() => { bootstrap(); }, []);
  useEffect(() => useAuth.subscribe((state, prev) => { if (!state.user && prev.user) qc.clear(); }), []);
  useEffect(() => { if (loaded && ready) SplashScreen.hideAsync().catch(() => {}); }, [loaded, ready]);
  if (!loaded || !ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ConfirmProvider>
            <Shell />
          </ConfirmProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
