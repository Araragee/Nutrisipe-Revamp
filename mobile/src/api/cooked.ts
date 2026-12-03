import { http } from './client';

export type CookedPhoto = File | { uri: string; name: string; type: string };

export function postCookedComment(postId: string, content: string, photo: CookedPhoto) {
  const form = new FormData();
  form.append('postId', postId);
  form.append('content', content);
  // React Native FormData also accepts a local file descriptor.
  form.append('photo', photo as Blob);
  return http.post('/comments/cooked', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  });
}
