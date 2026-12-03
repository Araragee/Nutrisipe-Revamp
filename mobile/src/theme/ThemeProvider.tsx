import { createContext, useContext, useState, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { themes, Theme } from './tokens';

type Mode = 'light' | 'dark' | 'system';
const Ctx = createContext<{ theme: Theme; mode: Mode; setMode: (m: Mode) => void }>({ theme: themes.light, mode: 'system', setMode: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const sys = useColorScheme();
  const [mode, setMode] = useState<Mode>('system');
  const resolved = mode === 'system' ? (sys ?? 'light') : mode;
  return <Ctx.Provider value={{ theme: themes[resolved], mode, setMode }}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx).theme;
export const useThemeMode = () => useContext(Ctx);
