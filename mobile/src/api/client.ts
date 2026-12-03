import { create, isAxiosError } from 'axios';
import { isWeb } from '../lib/storage';
import { forgetRevokedSession, getSessionToken, setSessionToken, useAuth } from '../stores/auth';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';
const ORIGIN = API_URL.replace(/\/api\/?$/, '');

export const http = create({ baseURL: API_URL, timeout: 10000, withCredentials: true });
const AUTH_TRANSPORT = 'X-Auth-Transport';
const isSignIn = (url?: string) => /^\/auth\/(login|register|google-login|dev-login)$/.test(url ?? '');

http.interceptors.request.use((config) => {
  if (!isWeb) {
    const token = getSessionToken();
    if (isSignIn(config.url)) config.headers.set(AUTH_TRANSPORT, 'bearer');
    else if (token) config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  async (response) => {
    if (response.config.headers.get(AUTH_TRANSPORT) === 'bearer') {
      const token = response.data?.data?.token;
      if (typeof token !== 'string' || !token) throw new Error('The server did not return a mobile session.');
      await setSessionToken(token);
    }
    return response;
  },
  async (error) => {
    if (isAxiosError(error) && error.response?.status === 401 && !isSignIn(error.config?.url)) {
      const token = getSessionToken();
      const authorization = error.config?.headers.get('Authorization');
      if (token ? authorization === `Bearer ${token}` : !authorization) {
        const user = useAuth.getState().user;
        if (token) await forgetRevokedSession();
        if (useAuth.getState().user === user) useAuth.getState().setUser(null);
      }
    }
    throw error;
  },
);

/** Uploaded images may come back as `/uploads/...`. */
export const assetUrl = (u?: string | null) => (!u ? undefined : u.startsWith('/') ? ORIGIN + u : u);

export const errorMessage = (e: any) => e?.response?.data?.message ?? e?.response?.data?.error ?? e?.message ?? 'Something went wrong';
