import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { updateProfile } from '../api/admin';
import { assetUrl, errorMessage } from '../api/client';
import { pickPhoto, uploadImage, type Picked } from '../api/media';
import { Avatar, BackHeader, Field, Icon, PrimaryButton, Txt } from '../components/ui';
import { initials } from '../lib/recipe';
import { useAuth } from '../stores/auth';
import { toast } from '../stores/ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';

export default function EditProfile() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return <Redirect href="/" />;

  async function choose() {
    try {
      const p = await pickPhoto([1, 1]);
      if (p) setPhoto(p);
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function save() {
    if (!displayName.trim()) return toast('Name can’t be empty');
    setBusy(true);
    try {
      const avatarUrl = photo ? await uploadImage(photo.upload) : user!.avatarUrl ?? '';
      const updated = await updateProfile({ displayName: displayName.trim(), bio: bio.trim(), avatarUrl });
      useAuth.getState().setUser({ ...user!, ...updated });
      toast('Profile updated');
      router.back();
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, gap: 22 }} keyboardShouldPersistTaps="handled">
        <BackHeader title="Edit profile" right={busy ? <ActivityIndicator color={palette.ember} /> : null} />

        <Pressable onPress={choose} accessibilityRole="button" accessibilityLabel="Change profile photo" style={{ alignSelf: 'center', alignItems: 'center', gap: 10 }}>
          <View>
            <Avatar name={initials(displayName || user.displayName)} url={photo?.uri ?? assetUrl(user.avatarUrl)} size={112} border={t.bg} />
            <View style={{ position: 'absolute', right: 0, bottom: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: palette.ember, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: t.bg }}>
              <Icon name="camera" size={17} color="#fff" />
            </View>
          </View>
          <Txt f="i6" size={13} color={palette.ember}>Change photo</Txt>
        </Pressable>

        <Field label="Name" value={displayName} onChangeText={setDisplayName} maxLength={100} autoCapitalize="words" />
        <Field label="Username" value={`@${user.username}`} editable={false} style={{ opacity: 0.6 }} hint="Usernames can’t be changed." />
        <Field label="Bio" value={bio} onChangeText={setBio} maxLength={500} multiline placeholder="What do you love to cook?" style={{ minHeight: 110, textAlignVertical: 'top' }} hint={`${bio.length}/500`} />

        <PrimaryButton label={busy ? 'Saving…' : 'Save'} onPress={save} disabled={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
