import { create } from 'zustand';
import { useChatStore } from './useChatStore';
import { useBlinkStore } from './useBlinkStore';
import { UserProfile } from '../types';
import { loginWithEmail, registerWithEmail, logoutUser, getUserProfile, subscribeToAuthState } from '../firebase/auth';
import { setupPresence } from '../firebase/presence';

interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  initAuth: () => () => void;
  signIn: (email: string, pass: string) => Promise<void>;
  signUp: (email: string, pass: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
  setUser: (user: UserProfile | null) => void;
}

let cleanupPresence: (() => void) | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isInitialized: false,
  error: null,

  initAuth: () => {
    set({ isLoading: true });

    const unsubscribe = subscribeToAuthState(async (firebaseUser) => {
      if (cleanupPresence) {
        cleanupPresence();
        cleanupPresence = null;
      }

      if (firebaseUser) {
        try {
          const profile = await getUserProfile(firebaseUser.uid);
          if (profile) {
            set({ user: profile, isLoading: false, isInitialized: true, error: null });
            cleanupPresence = setupPresence(firebaseUser.uid);
          } else {
            // Minimal profile if firestore read is delayed
            const fallback: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || 'User',
              createdAt: Date.now(),
            };
            set({ user: fallback, isLoading: false, isInitialized: true, error: null });
            cleanupPresence = setupPresence(firebaseUser.uid);
          }
        } catch {
          set({ user: null, isLoading: false, isInitialized: true });
        }
      } else {
        // Nothing from the previous account may stay on the device
        useChatStore.getState().reset();
        useBlinkStore.getState().clearText();
        set({ user: null, isLoading: false, isInitialized: true, error: null });
      }
    });

    return unsubscribe;
  },

  signIn: async (email, pass) => {
    set({ isLoading: true, error: null });
    try {
      const profile = await loginWithEmail(email, pass);
      set({ user: profile, isLoading: false, error: null });
    } catch (err: any) {
      let message = 'Failed to sign in. Please verify your credentials.';
      if (err.code === 'auth/invalid-email') message = 'Invalid email address format.';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        message = 'Incorrect email or password.';
      }
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  signUp: async (email, pass, name) => {
    set({ isLoading: true, error: null });
    try {
      const profile = await registerWithEmail(email, pass, name);
      set({ user: profile, isLoading: false, error: null });
    } catch (err: any) {
      let message = 'Failed to register account.';
      if (err.code === 'auth/email-already-in-use') message = 'This email is already registered.';
      if (err.code === 'auth/weak-password') message = 'Password must be at least 6 characters.';
      if (err.code === 'auth/invalid-email') message = 'Invalid email address format.';
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  signOut: async () => {
    set({ isLoading: true });
    try {
      if (cleanupPresence) {
        cleanupPresence();
        cleanupPresence = null;
      }
      await logoutUser();
      set({ user: null, isLoading: false, error: null });
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
    }
  },

  clearError: () => set({ error: null }),
  setUser: (user) => set({ user }),
}));

