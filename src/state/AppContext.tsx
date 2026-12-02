import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
} from 'react';
import type { Assessment, Settings } from '../types';
import {
  getAssessments,
  getSettings,
  getStorageWarning,
  resetAll,
  saveAssessment,
  saveSettings,
  seedDemoData,
  subscribeStorageWarning,
} from '../lib/storage';

interface AppState {
  assessments: Assessment[];
  settings: Settings;
  loading: boolean;
  storageWarning: string | null;
}

type AppAction =
  | { type: 'SET_ALL'; assessments: Assessment[]; settings: Settings }
  | { type: 'UPSERT_ASSESSMENT'; assessment: Assessment }
  | { type: 'SET_SETTINGS'; settings: Settings }
  | { type: 'SET_WARNING'; warning: string | null };

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_ALL':
      return {
        ...state,
        assessments: action.assessments,
        settings: action.settings,
        loading: false,
      };
    case 'UPSERT_ASSESSMENT': {
      const idx = state.assessments.findIndex(
        (a) => a.id === action.assessment.id,
      );
      const next = [...state.assessments];
      if (idx >= 0) {
        next[idx] = action.assessment;
      } else {
        next.push(action.assessment);
      }
      return { ...state, assessments: next };
    }
    case 'SET_SETTINGS':
      return { ...state, settings: action.settings };
    case 'SET_WARNING':
      return { ...state, storageWarning: action.warning };
    default:
      return state;
  }
}

interface AppContextValue extends AppState {
  refreshAssessments: () => Promise<void>;
  saveAssessmentItem: (a: Assessment) => Promise<void>;
  loadDemoData: () => Promise<void>;
  resetAllData: () => Promise<void>;
  updateSettings: (s: Settings) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    assessments: [],
    settings: { useAiJudge: false },
    loading: true,
    storageWarning: getStorageWarning(),
  });

  const refreshAssessments = useCallback(async () => {
    const [assessments, settings] = await Promise.all([
      getAssessments(),
      getSettings(),
    ]);
    dispatch({ type: 'SET_ALL', assessments, settings });
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeStorageWarning((warning) => {
      dispatch({ type: 'SET_WARNING', warning });
    });
    void refreshAssessments().then(() => {
      const currentWarning = getStorageWarning();
      if (currentWarning) {
        dispatch({ type: 'SET_WARNING', warning: currentWarning });
      }
    });
    return unsubscribe;
  }, [refreshAssessments]);

  const saveAssessmentItem = useCallback(async (a: Assessment) => {
    await saveAssessment(a);
    dispatch({ type: 'UPSERT_ASSESSMENT', assessment: a });
  }, []);

  const loadDemoData = useCallback(async () => {
    await seedDemoData();
    await refreshAssessments();
  }, [refreshAssessments]);

  const resetAllData = useCallback(async () => {
    await resetAll();
    await refreshAssessments();
  }, [refreshAssessments]);

  const updateSettings = useCallback(async (s: Settings) => {
    await saveSettings(s);
    dispatch({ type: 'SET_SETTINGS', settings: s });
  }, []);

  return (
    <AppContext.Provider
      value={{
        ...state,
        refreshAssessments,
        saveAssessmentItem,
        loadDemoData,
        resetAllData,
        updateSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
