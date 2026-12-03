import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glow } from '../../components/Glow';
import { CookedPhotoSheet } from '../../components/cook/CookedPhotoSheet';
import { sheetGone } from '../../components/Pickers';
import { Icon, PrimaryButton, ToastHost, Txt } from '../../components/ui';
import { usePost } from '../../api/queries';
import { haptic } from '../../lib/haptics';
import { ConfirmProvider, useConfirm } from '../../hooks/useConfirm';
import { toast } from '../../stores/ui';
import { palette } from '../../theme/tokens';

// Own ConfirmProvider: the root one's <Modal> can't present over this native modal (iOS crash).
export default function CookRoute() {
  return <ConfirmProvider><CookMode /></ConfirmProvider>;
}

function CookMode() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const confirm = useConfirm();
  const post = usePost(id);
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [share, setShare] = useState<'closed' | 'open' | 'posted'>('closed');
  const steps = [...(post.data?.recipe?.instructions ?? [])].sort((a, b) => a.step - b.step).map((s) => s.text);
  const n = steps.length;
  const last = n > 0 && step >= n - 1;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const askLeave = async () => {
    if (await confirm({ title: 'Leave cook mode?', message: `You're on step ${step + 1} of ${n}.`, confirmLabel: 'Leave', danger: true })) leave();
  };
  const go = (d: number) => { haptic.light(); setStep((s) => Math.max(0, Math.min(n - 1, s + d))); };
  const done = () => {
    haptic.light();
    toast(`Enjoy your ${post.data?.title ?? 'meal'}`);
    leave();
  };
  const shared = async () => {
    setShare('posted');
    haptic.light();
    toast('Shared to the recipe');
    void queryClient.invalidateQueries({ queryKey: ['post', id] });
    void queryClient.invalidateQueries({ queryKey: ['comments', id] });
    await sheetGone();
    leave();
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.landingBg }}>
      <StatusBar style="light" />
      <Glow color={palette.landingGlow} cx={0.5} cy={0.35} r={0.8} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={askLeave} disabled={share === 'posted'} accessibilityLabel="Leave cook mode" accessibilityRole="button" hitSlop={6} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={18} color="#fff" stroke={2.2} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt f="m7" size={10} color={palette.emberLight} style={{ letterSpacing: 2.5 }}>COOK MODE</Txt>
            <Txt f="m8" size={16} color="#fff" lines={1}>{post.data?.title ?? ''}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 18 }}>
          {steps.map((_, i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? palette.emberLight : 'rgba(255,255,255,.18)' }} />)}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26, paddingVertical: 24 }}>
        {post.isLoading ? <ActivityIndicator color={palette.emberLight} /> : n === 0 ? (
          <Txt f="m7" size={20} color="#fff">This recipe has no steps yet.</Txt>
        ) : (
          <Animated.View key={step} entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)}>
            <Txt f="m7" size={11} color="rgba(255,255,255,.55)" style={{ letterSpacing: 2.5, marginBottom: 14 }}>STEP {step + 1} OF {n}</Txt>
            <Txt f="m7" size={28} color="#fff" style={{ lineHeight: 36 }}>{steps[step]}</Txt>
            {last && (
              <View style={{ marginTop: 28, padding: 16, gap: 16, borderRadius: 22, borderWidth: 1, borderColor: palette.emberSoftDark, backgroundColor: palette.imageBase }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.emberSoftDark }}>
                    <Icon name="check" size={21} color={palette.emberLight} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Txt f="m8" size={18} color="#fff">Nice work!</Txt>
                    <Txt size={13} color="rgba(255,255,255,.7)">Share how your dish turned out.</Txt>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <PrimaryButton label="I made this" onPress={() => setShare('open')} disabled={share === 'posted'} style={{ flex: 2 }} />
                  <Pressable onPress={done} disabled={share === 'posted'} accessibilityRole="button"
                    style={{ flex: 1, height: 52, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', alignItems: 'center', justifyContent: 'center' }}>
                    <Txt f="m7" size={15} color="#fff">Done</Txt>
                  </Pressable>
                </View>
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 12) + 10 }}>
        <Pressable onPress={() => go(-1)} disabled={step === 0 || share === 'posted'} accessibilityRole="button"
          style={{ flex: last ? undefined : 1, minWidth: last ? 96 : undefined, height: 52, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', backgroundColor: 'rgba(255,255,255,.05)', alignItems: 'center', justifyContent: 'center', opacity: step === 0 ? 0.4 : 1 }}>
          <Txt f="m7" size={15} color="#fff">Back</Txt>
        </Pressable>
        {!last && <PrimaryButton label={n === 0 ? 'Done' : 'Next step'} onPress={() => go(1)} style={{ flex: 2 }} disabled={n === 0} />}
      </View>
      <CookedPhotoSheet open={share === 'open'} postId={id} onClose={() => setShare('closed')} onPosted={shared} />
      <ToastHost />
    </View>
  );
}
