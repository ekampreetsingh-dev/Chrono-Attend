import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { EffectsMode, ThemePreference } from '../types/domain';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  effectsMode: EffectsMode;
  resolvedEffects: 'full' | 'lite';
  setPreference: (pref: ThemePreference) => void;
  setEffectsMode: (mode: EffectsMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'chronoattend_theme';
const EFFECTS_KEY = 'chronoattend_effects_mode';

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function detectLowEndDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const reduceTrans = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
    if (reduceTrans) return true;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
    const lowCores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
    return lowMem || lowCores;
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'system';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'system';
  });

  const [effectsMode, setEffectsModeState] = useState<EffectsMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = window.localStorage.getItem(EFFECTS_KEY);
    if (saved === 'auto' || saved === 'full' || saved === 'lite') return saved;
    return 'auto';
  });

  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const [lowEnd, setLowEnd] = useState<boolean>(detectLowEndDevice);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);

    const tq = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const onTrans = () => setLowEnd(detectLowEndDevice());
    tq.addEventListener('change', onTrans);

    return () => {
      mq.removeEventListener('change', onChange);
      tq.removeEventListener('change', onTrans);
    };
  }, []);

  const resolvedTheme: 'light' | 'dark' = preference === 'system' ? systemTheme : preference;
  const resolvedEffects: 'full' | 'lite' = effectsMode === 'auto' ? (lowEnd ? 'lite' : 'full') : effectsMode;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-effects', resolvedEffects);
  }, [resolvedEffects]);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    try {
      if (pref === 'system') window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // Ignore storage error
    }
  };

  const setEffectsMode = (mode: EffectsMode) => {
    setEffectsModeState(mode);
    try {
      window.localStorage.setItem(EFFECTS_KEY, mode);
    } catch {
      // Ignore storage error
    }
  };

  const toggleTheme = () => {
    setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeContext.Provider
      value={{ preference, resolvedTheme, effectsMode, resolvedEffects, setPreference, setEffectsMode, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
