import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accountApi, useBlockedUsers, useUnblockUser } from '../api/account';
import { assetUrl, errorMessage } from '../api/client';
import { Avatar, Icon, RoundButton, Txt } from '../components/ui';
import { useConfirm, type ConfirmOptions } from '../hooks/useConfirm';
import { fmt } from '../lib/date';
import { haptic } from '../lib/haptics';
import { initials } from '../lib/recipe';
import { useAuth } from '../stores/auth';
import { toast } from '../stores/ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';

export default function Settings() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const confirm = useConfirm();
  const blocked = useBlockedUsers(!!user);
  const unblock = useUnblockUser();
  const [busy, setBusy] = useState(false);
  const disabled = busy || unblock.isPending;

  if (!user) return <Redirect href="/" />;

  async function runAccountAction(action: () => Promise<unknown>, options: ConfirmOptions) {
    setBusy(true);
    try {
      if (!(await confirm(options))) return;
      await action();
      useAuth.getState().setUser(null);
      router.replace('/');
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    const { scheduledAt } = await accountApi.deleteMe();
    const date = fmt(new Date(scheduledAt), { month: 'long', day: 'numeric', year: 'numeric' });
    toast(`Account deletion scheduled for ${date}`);
  }

  const panel = { backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: 20 };
  const row = { minHeight: 52, justifyContent: 'center' as const, paddingHorizontal: 16, paddingVertical: 10 };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, gap: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <RoundButton label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}>
          <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevronRight" size={19} color={t.text} /></View>
        </RoundButton>
        <Txt f="m8" size={26}>Settings</Txt>
        {busy && <ActivityIndicator color={palette.ember} />}
      </View>

      <View style={{ gap: 8 }}>
        <Txt f="m7" size={16}>Account</Txt>
        <View style={panel}>
          <Pressable accessibilityRole="button" disabled={disabled} style={row} onPress={() => runAccountAction(accountApi.logout, {
            title: 'Sign out?', message: 'You can sign back in any time.', confirmLabel: 'Sign out',
          })}>
            <Txt f="i6">Sign out</Txt>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={disabled} style={[row, { borderTopWidth: 1, borderColor: t.border }]} onPress={() => runAccountAction(accountApi.logoutAll, {
            title: 'Sign out of all devices?', message: 'You’ll need to sign in again on each device.', confirmLabel: 'Sign out everywhere',
          })}>
            <Txt f="i6">Sign out of all devices</Txt>
          </Pressable>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Txt f="m7" size={16}>Blocked users</Txt>
        <View style={panel}>
          {blocked.isPending ? <ActivityIndicator color={palette.ember} style={{ margin: 16 }} /> : blocked.isError ? (
            <Pressable accessibilityRole="button" style={row} onPress={() => blocked.refetch()}>
              <Txt color={t.text2}>Couldn’t load blocked users. Tap to retry.</Txt>
            </Pressable>
          ) : blocked.data.length === 0 ? (
            <View style={row}><Txt color={t.text2}>You haven’t blocked anyone.</Txt></View>
          ) : blocked.data.map((blockedUser, index) => (
            <View key={blockedUser.id} style={{ ...row, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: index ? 1 : 0, borderColor: t.border }}>
              <Avatar name={initials(blockedUser.displayName)} url={assetUrl(blockedUser.avatarUrl)} />
              <View style={{ flex: 1 }}>
                <Txt f="i6" lines={1}>{blockedUser.displayName}</Txt>
                <Txt size={12} color={t.text2} lines={1}>@{blockedUser.username}</Txt>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Unblock ${blockedUser.displayName}`} disabled={disabled} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }} onPress={() => {
                haptic.light();
                unblock.mutate(blockedUser.id, { onError: (error) => toast(errorMessage(error)) });
              }}>
                <Txt f="i6" color={t.text2}>{unblock.isPending && unblock.variables === blockedUser.id ? 'Unblocking…' : 'Unblock'}</Txt>
              </Pressable>
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Txt f="m7" size={16}>Danger zone</Txt>
        <Pressable accessibilityRole="button" disabled={disabled} style={[panel, row]} onPress={() => runAccountAction(deleteAccount, {
          title: 'Delete your account?',
          message: 'We’ll sign you out and schedule your account for permanent deletion after a 7-day grace period.',
          confirmLabel: 'Delete account',
          danger: true,
        })}>
          <Txt f="i7" color={t.dark ? palette.emberLight : palette.danger}>Delete account</Txt>
        </Pressable>
      </View>
    </ScrollView>
  );
}
