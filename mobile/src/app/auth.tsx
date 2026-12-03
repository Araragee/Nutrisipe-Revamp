import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lockup } from '../components/Logo';
import { Loader } from '../components/Loader';
import { Glow } from '../components/Glow';
import { Icon, PrimaryButton, Txt, font } from '../components/ui';
import { palette } from '../theme/tokens';
import { authApi } from '../api/queries';
import { errorMessage } from '../api/client';
import { useAuth } from '../stores/auth';

// No auth screen in the mockup: dark Landing styling, same fields as the web Login/Register views.
export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'login' | 'register'>(params.mode === 'register' ? 'register' : 'login');
  const [form, setForm] = useState({ email: '', password: '', displayName: '', username: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [splash, setSplash] = useState(false);
  const insets = useSafeAreaInsets();
  const setUser = useAuth((s) => s.setUser);
  const isReg = mode === 'register';

  const submit = async () => {
    setError(null);
    if (!form.email.trim() || form.password.length < (isReg ? 8 : 1)) {
      setError(isReg ? 'Enter your email and a password of 8+ characters.' : 'Enter your email and password.');
      return;
    }
    if (isReg && (!form.displayName.trim() || !/^[a-zA-Z0-9_]{3,}$/.test(form.username))) {
      setError('Add your name and a username (3+ letters, numbers or _).');
      return;
    }
    setBusy(true);
    try {
      const res = isReg
        ? await authApi.register({ email: form.email.trim(), password: form.password, displayName: form.displayName.trim(), username: form.username.trim() })
        : await authApi.login(form.email.trim(), form.password);
      setSplash(true);
      await new Promise((r) => setTimeout(r, 1600));
      setUser(res.user);
      router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(e));
      setSplash(false);
    } finally {
      setBusy(false);
    }
  };

  if (splash) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.landingBg, alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar style="light" />
        <Glow color={palette.landingGlow} cx={0.5} cy={0.45} r={0.7} />
        <Loader size={84} label="Heating up the pan…" dark />
      </View>
    );
  }

  const field = (key: keyof typeof form, placeholder: string, extra: Partial<React.ComponentProps<typeof TextInput>> = {}) => (
    <TextInput
      value={form[key]}
      onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))}
      placeholder={placeholder}
      placeholderTextColor="rgba(255,255,255,.4)"
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={placeholder}
      style={{ height: 52, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', backgroundColor: 'rgba(255,255,255,.05)', paddingHorizontal: 16, color: '#fff', fontFamily: font.i5, fontSize: 15 }}
      {...extra}
    />
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: palette.landingBg }}>
      <StatusBar style="light" />
      <Glow color={palette.landingGlow} cx={0.5} cy={0.2} r={0.8} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: Math.max(insets.top, 12) + 14, paddingHorizontal: 24, paddingBottom: insets.bottom + 30 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Lockup dark />
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Back" hitSlop={10}>
            <Icon name="x" color="rgba(255,255,255,.75)" />
          </Pressable>
        </View>
        <Txt f="m7" size={11} color={palette.emberLight} style={{ letterSpacing: 3.5, marginTop: 56 }}>{isReg ? 'JOIN SIZZL' : 'WELCOME BACK'}</Txt>
        <Txt f="m9" size={34} color="#fff" style={{ letterSpacing: -1, marginTop: 8, marginBottom: 24 }}>{isReg ? 'Create your account' : 'Sign in'}</Txt>
        <View style={{ gap: 10 }}>
          {isReg && field('displayName', 'Your name', { autoCapitalize: 'words' })}
          {isReg && field('username', 'Username')}
          {field('email', 'Email', { keyboardType: 'email-address', textContentType: 'emailAddress', autoComplete: 'email' })}
          {field('password', 'Password', { secureTextEntry: true, textContentType: isReg ? 'newPassword' : 'password', onSubmitEditing: submit })}
        </View>
        {error ? <Txt f="i5" size={13} color="#ff9b7a" style={{ marginTop: 12 }}>{error}</Txt> : null}
        <PrimaryButton label={busy ? 'One sec…' : isReg ? 'Create free account' : 'Sign in'} onPress={submit} disabled={busy} style={{ marginTop: 22 }} />
        <Pressable onPress={() => { setMode(isReg ? 'login' : 'register'); setError(null); }} style={{ marginTop: 18, alignItems: 'center' }}>
          <Txt f="i6" size={13} color="rgba(255,255,255,.7)">{isReg ? 'I already have an account' : 'New here? Create an account'}</Txt>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
