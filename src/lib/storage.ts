import type { Assessment, Settings } from '../types';

const STORAGE_KEY = 'tracelab.v1';

interface StoragePayload {
  assessments: Assessment[];
  settings: Settings;
}

const DEFAULT_SETTINGS: Settings = {
  useAiJudge: false,
};

let memoryStore: StoragePayload = {
  assessments: [],
  settings: { ...DEFAULT_SETTINGS },
};

let usingMemoryFallback = false;
let storageWarning: string | null = null;
const warningListeners = new Set<(warning: string | null) => void>();

function setWarning(msg: string | null): void {
  storageWarning = msg;
  for (const listener of warningListeners) {
    listener(msg);
  }
}

export function getStorageWarning(): string | null {
  return storageWarning;
}

export function subscribeStorageWarning(
  listener: (warning: string | null) => void,
): () => void {
  warningListeners.add(listener);
  return () => {
    warningListeners.delete(listener);
  };
}

function canUseLocalStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function isValidPayload(val: unknown): val is StoragePayload {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  if (!Array.isArray(obj.assessments)) return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;
  return true;
}

function readStore(): StoragePayload {
  if (usingMemoryFallback || !canUseLocalStorage()) {
    return memoryStore;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        assessments: [],
        settings: { ...DEFAULT_SETTINGS },
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPayload(parsed)) {
      const empty: StoragePayload = {
        assessments: [],
        settings: { ...DEFAULT_SETTINGS },
      };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
      } catch {
        usingMemoryFallback = true;
      }
      setWarning('Saved data was corrupted and has been reset.');
      return empty;
    }
    return {
      assessments: parsed.assessments,
      settings: {
        useAiJudge: Boolean(parsed.settings.useAiJudge),
      },
    };
  } catch {
    // Distinguish parse failure vs localStorage security/quota error
    let rawCheck: string | null = null;
    try {
      rawCheck = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      usingMemoryFallback = true;
      setWarning('Browser storage is unavailable. Changes are kept in memory for this session.');
      return memoryStore;
    }
    if (rawCheck !== null) {
      const empty: StoragePayload = {
        assessments: [],
        settings: { ...DEFAULT_SETTINGS },
      };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
      } catch {
        usingMemoryFallback = true;
      }
      setWarning('Saved data was corrupted and has been reset.');
      return empty;
    }
    usingMemoryFallback = true;
    setWarning('Browser storage is unavailable. Changes are kept in memory for this session.');
    return memoryStore;
  }
}

function writeStore(payload: StoragePayload): void {
  memoryStore = payload;
  if (usingMemoryFallback || !canUseLocalStorage()) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    usingMemoryFallback = true;
    setWarning('Browser storage failed. Changes are kept in memory for this session.');
  }
}

export async function getAssessments(): Promise<Assessment[]> {
  const store = readStore();
  return [...store.assessments];
}

export async function getAssessmentByToken(token: string): Promise<Assessment | null> {
  const store = readStore();
  const found = store.assessments.find((a) => a.token === token);
  return found ?? null;
}

export async function getAssessmentById(id: string): Promise<Assessment | null> {
  const store = readStore();
  const found = store.assessments.find((a) => a.id === id);
  return found ?? null;
}

export async function saveAssessment(a: Assessment): Promise<void> {
  const store = readStore();
  const idx = store.assessments.findIndex((item) => item.id === a.id);
  const nextAssessments = [...store.assessments];
  if (idx >= 0) {
    nextAssessments[idx] = a;
  } else {
    nextAssessments.push(a);
  }
  writeStore({
    ...store,
    assessments: nextAssessments,
  });
}

export async function resetAll(): Promise<void> {
  const empty: StoragePayload = {
    assessments: [],
    settings: { ...DEFAULT_SETTINGS },
  };
  writeStore(empty);
}

export async function getSettings(): Promise<Settings> {
  const store = readStore();
  return { ...store.settings };
}

export async function saveSettings(s: Settings): Promise<void> {
  const store = readStore();
  writeStore({
    ...store,
    settings: { useAiJudge: Boolean(s.useAiJudge) },
  });
}

export async function seedDemoData(): Promise<void> {
  const { buildDemoAssessments } = await import('../data/demo');
  const demoAssessments = await buildDemoAssessments();
  const store = readStore();
  const demoIds = new Set(demoAssessments.map((d) => d.id));
  const filtered = store.assessments.filter((a) => !demoIds.has(a.id));
  writeStore({
    ...store,
    assessments: [...filtered, ...demoAssessments],
  });
}
