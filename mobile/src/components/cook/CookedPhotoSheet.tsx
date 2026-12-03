import { useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { errorMessage } from '../../api/client';
import { postCookedComment, type CookedPhoto } from '../../api/cooked';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';
import { font, Icon, PrimaryButton, Sheet, Txt } from '../ui';

const noteLimit = 1000;
const photoLimit = 5 * 1024 * 1024;
const maxPhotoDimension = 3200;
const photoExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.7,
};
const photoSources = [
  { source: 'camera', label: 'Take photo', icon: 'camera' },
  { source: 'library', label: 'Photo library', icon: 'photo' },
] as const;

type Props = { open: boolean; postId: string; onClose: () => void; onPosted: () => Promise<void> };

export function CookedPhotoSheet({ open, postId, onClose, onPosted }: Props) {
  const t = useTheme();
  const [photo, setPhoto] = useState<{ uri: string; upload: CookedPhoto } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'picking' | 'posting' | null>(null);
  const busyRef = useRef(false);

  async function pickPhoto(source: 'camera' | 'library') {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy('picking');
    setError('');
    Keyboard.dismiss();

    try {
      const camera = source === 'camera';
      if (Platform.OS !== 'web') {
        const permission = await (camera
          ? ImagePicker.requestCameraPermissionsAsync()
          : ImagePicker.requestMediaLibraryPermissionsAsync());
        if (!permission.granted) {
          setError(camera
            ? 'Camera access was denied. Enable it in Settings or choose a photo from your library.'
            : 'Photo library access was denied. Enable it in Settings or take a photo.');
          return;
        }
      }

      const result = await (camera
        ? ImagePicker.launchCameraAsync(pickerOptions)
        : ImagePicker.launchImageLibraryAsync(pickerOptions));
      if (result.canceled) return;

      const asset = result.assets[0];
      const type = asset.file?.type ?? asset.mimeType ?? '';
      const extension = photoExtensions[type];
      if (!extension || (asset.fileSize ?? 0) > photoLimit) {
        setError('Choose a JPEG, PNG, WebP, or GIF photo up to 5 MB.');
        return;
      }
      if (Platform.OS !== 'web' && Math.max(asset.width, asset.height) > maxPhotoDimension) {
        setError(`Crop the photo to ${maxPhotoDimension} pixels or less on each side, or choose a smaller photo.`);
        return;
      }

      setPhoto({ uri: asset.uri, upload: asset.file ?? { uri: asset.uri, name: `dish.${extension}`, type } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function post() {
    const content = note.trim();
    if (busyRef.current || !photo || !content) return;
    busyRef.current = true;
    setBusy('posting');
    setError('');
    Keyboard.dismiss();

    try {
      await postCookedComment(postId, content, photo.upload);
      await onPosted();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  return (
    <Sheet open={open} onClose={() => { if (!busyRef.current) onClose(); }} title="I made this">
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, gap: 12 }}>
        <Txt color={t.text2}>Share a photo and a note in the recipe’s comments.</Txt>
        {photo && <Image source={{ uri: photo.uri }} accessibilityLabel="Preview of your dish" accessible style={{ height: 140, borderRadius: 16, backgroundColor: t.bg2 }} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {photoSources.map(({ source, label, icon }) => (
            <Pressable key={source} onPress={() => pickPhoto(source)} accessibilityRole="button" disabled={!!busy}
              style={{ flex: 1, minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, paddingHorizontal: 8 }}>
              <Icon name={icon} size={18} color={t.text2} />
              <Txt f="i6" size={13}>{label}</Txt>
            </Pressable>
          ))}
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt f="i6" size={13}>Note</Txt>
            <Txt size={12} color={t.text2}>{note.length}/{noteLimit}</Txt>
          </View>
          <TextInput multiline maxLength={noteLimit} accessibilityLabel="Note" placeholder="How did it turn out?" placeholderTextColor={t.text3}
            value={note} onChangeText={setNote} editable={!busy}
            style={{ minHeight: 82, maxHeight: 140, textAlignVertical: 'top', borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, padding: 12, color: t.text, fontFamily: font.i4, fontSize: 15 }} />
        </View>
        {error !== '' && (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Txt color={t.dark ? palette.emberLight : palette.danger}>{error}</Txt>
          </View>
        )}
        <PrimaryButton label={busy === 'posting' ? 'Posting…' : 'Post'} onPress={post} disabled={!!busy || !photo || !note.trim()} />
      </ScrollView>
    </Sheet>
  );
}
