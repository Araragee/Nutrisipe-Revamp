import * as ImagePicker from 'expo-image-picker';
import { http } from './client';
import type { ApiResponse } from './types';

type Upload = File | { uri: string; name: string; type: string };
export type Picked = { uri: string; upload: Upload };

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MAX_BYTES = 5 * 1024 * 1024;

/** Library picker. Resolves null on cancel; throws a readable message on denial or a bad file. */
export async function pickPhoto(aspect: [number, number]): Promise<Picked | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Photo library access was denied. Enable it in Settings.');
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const type = asset.file?.type ?? asset.mimeType ?? '';
  if (!EXT[type] || (asset.fileSize ?? 0) > MAX_BYTES) throw new Error('Choose a JPEG, PNG, WebP, or GIF photo up to 5 MB.');
  return { uri: asset.uri, upload: asset.file ?? { uri: asset.uri, name: `photo.${EXT[type]}`, type } };
}

export async function uploadImage(upload: Upload): Promise<string> {
  const form = new FormData();
  form.append('image', upload as Blob);
  const r = await http.post<ApiResponse<{ imageUrl: string }>>('/upload/image', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 });
  return r.data.data.imageUrl;
}
