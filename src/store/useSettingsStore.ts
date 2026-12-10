import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlinkSettings } from '../types';

export const DEFAULT_SETTINGS: BlinkSettings = {
  shortBlinkMin: 100,
  shortBlinkMax: 350,
  longBlinkMin: 500,
  longBlinkMax: 1200,
  letterGapTimeout: 800,
  wordGapTimeout: 1800,
  earThreshold: 0.22,
  soundFeedback: true,
  vibrateFeedback: true,
  highContrast: false,
  pythonServiceUrl: 'ws://10.0.2.2:8765/ws/blink',
};

interface SettingsStore extends BlinkSettings {
  isLoaded: boolean;
  loadSettings: () => Promise<void>;
  updateSetting: <K extends keyof BlinkSettings>(key: K, value: BlinkSettings[K]) => Promise<void>;
  resetSettings: () => Promise<void>;
}

const SETTINGS_STORAGE_KEY = '@eyeblink_settings_v1';

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...DEFAULT_SETTINGS,
  isLoaded: false,

  loadSettings: async () => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        set({ ...parsed, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  updateSetting: async (key, value) => {
    const current = get();
    const updated = { ...current, [key]: value };
    set({ [key]: value });
    try {
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  },

  resetSettings: async () => {
    set({ ...DEFAULT_SETTINGS });
    try {
      await AsyncStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch (e) {
      console.warn('Failed to reset settings:', e);
    }
  },
}));

