import { create } from 'zustand';
import type { User } from '../api/types';
import { isWeb, storage } from '../lib/storage';

const SESSION_KEY = 'sizzl.sessionToken';
let sessionToken: string | null = null;
let tokenWrite = Promise.resolve();

export const getSessionToken = () => sessionToken;

export async function restoreSessionToken() {
  if (!isWeb) sessionToken = await storage.get(SESSION_KEY);
}

export function setSessionToken(token: string | null): Promise<void> {
  if (isWeb) return Promise.resolve();
  // Queue writes so a late session cleanup cannot erase a newly saved sign-in.
  const write = tokenWrite.then(async () => {
    if (token === null) await storage.del(SESSION_KEY);
    else await storage.set(SESSION_KEY, token);
    sessionToken = token;
  });
  tokenWrite = write.catch(() => {});
  return write;
}

export function forgetRevokedSession() {
  sessionToken = null;
  return setSessionToken(null).catch(() => {});
}

type AuthState = {
  user: User | null;
  ready: boolean;
  setUser: (user: User | null) => void;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user, ready: true }),
}));
