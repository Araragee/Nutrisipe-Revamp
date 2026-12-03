import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// ponytail: SecureStore on native, localStorage on web. Swap grocery checks to MMKV if the list ever gets big (SecureStore warns > 2 KB).
export const isWeb = Platform.OS === 'web';

export const storage = {
  get: (k: string): Promise<string | null> => (isWeb ? Promise.resolve(localStorage.getItem(k)) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string): Promise<void> => (isWeb ? Promise.resolve(localStorage.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  del: (k: string): Promise<void> => (isWeb ? Promise.resolve(localStorage.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};
