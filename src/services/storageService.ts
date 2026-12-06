import { CATEGORY_META } from '../constants/legalFramework';
import type { AppConfig, HistoryRecord } from '../types/lesson';

const CONFIG_STORAGE_KEY = 'ailip_config_v1';
const HISTORY_STORAGE_KEY = 'ailip_history_v1';
const MAX_HISTORY_ITEMS = 40;

export const DEFAULT_APP_CONFIG: AppConfig = {
  apiKey: '',
  model: 'gemini-2.5-flash',
  level: 'THCS',
  subject: 'Toán học',
  enabledCategories: {
    NLS: true,
    AI: true,
    ATNM: true,
  },
  colors: {
    NLS: CATEGORY_META.NLS.defaultColor,
    AI: CATEGORY_META.AI.defaultColor,
    ATNM: CATEGORY_META.ATNM.defaultColor,
  },
};

export function loadAppConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...DEFAULT_APP_CONFIG,
      ...parsed,
      enabledCategories: {
        ...DEFAULT_APP_CONFIG.enabledCategories,
        ...(parsed.enabledCategories ?? {}),
      },
      colors: {
        ...DEFAULT_APP_CONFIG.colors,
        ...(parsed.colors ?? {}),
      },
    };
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export function saveAppConfig(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendHistoryRecord(record: HistoryRecord): HistoryRecord[] {
  const existing = loadHistory();
  const next = [record, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota overflow
  }
  return next;
}

export function deleteHistoryRecord(id: string): HistoryRecord[] {
  const next = loadHistory().filter((item) => item.id !== id);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearAllHistory(): HistoryRecord[] {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}
