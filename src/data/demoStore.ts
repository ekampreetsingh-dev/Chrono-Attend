import type { DemoDatabase } from '../types/domain';
import { buildDemoSeed, DEMO_SCHEMA_VERSION } from './demoSeed';

const STORAGE_KEY = 'chronoattend_demo_db_v1';

export function loadDemoDatabase(): DemoDatabase {
  if (typeof window === 'undefined') return buildDemoSeed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildDemoSeed();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (!parsed || parsed.schemaVersion !== DEMO_SCHEMA_VERSION || !Array.isArray(parsed.teachers)) {
      const seed = buildDemoSeed();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return buildDemoSeed();
  }
}

export function saveDemoDatabase(db: DemoDatabase): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch (err) {
    console.warn('[ChronoAttend] Unable to persist demo data to localStorage:', err);
    return false;
  }
}

export function resetDemoDatabase(): DemoDatabase {
  const seed = buildDemoSeed();
  saveDemoDatabase(seed);
  return seed;
}

export const isSupabaseConfigured = (): boolean => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && import.meta.env.VITE_DATA_PROVIDER === 'supabase');
};
