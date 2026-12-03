import { createContext, useCallback, useContext, useRef, useState, ReactNode } from 'react';
import { Modal, Pressable, View, Text } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { haptic } from '../lib/haptics';
import { palette } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';

// Mirrors frontend/src/composables/useConfirm + ConfirmDialog.vue: await confirm({...}) → boolean
export type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
const Ctx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | undefined>(undefined);
  const confirm = useCallback((o: ConfirmOptions) => { setOpts(o); return new Promise<boolean>(r => (resolver.current = r)); }, []);
  const settle = (v: boolean) => { if (v) (opts?.danger ? haptic.medium : haptic.light)(); resolver.current?.(v); setOpts(null); };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Modal transparent visible={!!opts} animationType="fade" onRequestClose={() => settle(false)}>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
          <BlurView intensity={20} tint="dark" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <Pressable accessibilityLabel="Cancel" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,9,7,0.5)' }} onPress={() => settle(false)} />
          <View style={{ borderRadius: 28, boxShadow: '0 24px 80px rgba(20,10,0,.3)', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, padding: 22, paddingTop: 24, paddingBottom: 18 }}>
            <Text style={{ fontFamily: 'Montserrat_800ExtraBold', fontSize: 19, lineHeight: 24, color: t.text, marginBottom: 8 }}>{opts?.title}</Text>
            {opts?.message ? <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21.7, color: t.text2 }}>{opts.message}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
              <Pressable onPress={() => settle(false)} style={{ flex: 1, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: t.text }}>{opts?.cancelLabel ?? 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={() => settle(true)} style={{ flex: 1, height: 48, borderRadius: 14, overflow: 'hidden' }}>
                <LinearGradient colors={opts?.danger ? [palette.danger, palette.danger] : [palette.ember, palette.emberLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: 'Montserrat_700Bold', fontSize: 14, color: '#fff' }}>{opts?.confirmLabel ?? 'Confirm'}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Ctx.Provider>
  );
}
