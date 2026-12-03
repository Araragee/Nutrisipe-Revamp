import { create } from 'zustand';
import { storage } from '../lib/storage';

// Toast
type ToastState = { msg: string | null; show: (m: string) => void };
let timer: ReturnType<typeof setTimeout> | undefined;
export const useToast = create<ToastState>((set) => ({
  msg: null,
  show: (msg) => { clearTimeout(timer); set({ msg }); timer = setTimeout(() => set({ msg: null }), 1800); },
}));
export const toast = (m: string) => useToast.getState().show(m);

// Optimistic social state: overrides server flags until the next refetch settles.
type SocialState = {
  saved: Record<string, boolean>;
  following: Record<string, boolean>;
  setSaved: (id: string, v: boolean) => void;
  setFollowing: (id: string, v: boolean) => void;
};
export const useSocial = create<SocialState>((set) => ({
  saved: {},
  following: {},
  setSaved: (id, v) => set((s) => ({ saved: { ...s.saved, [id]: v } })),
  setFollowing: (id, v) => set((s) => ({ following: { ...s.following, [id]: v } })),
}));

// Grocery checks, persisted.
const CHECKS = 'sizzl.groceryChecks';
type ChecksState = { checks: Record<string, boolean>; load: () => Promise<void>; toggle: (k: string) => void; reset: () => void };
export const useChecks = create<ChecksState>((set, get) => ({
  checks: {},
  load: async () => { try { set({ checks: JSON.parse((await storage.get(CHECKS)) ?? '{}') }); } catch {} },
  toggle: (k) => { const checks = { ...get().checks, [k]: !get().checks[k] }; set({ checks }); storage.set(CHECKS, JSON.stringify(checks)); },
  reset: () => { set({ checks: {} }); storage.del(CHECKS); },
}));
