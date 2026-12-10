import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

// Firebase configuration using environment variables with project defaults
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCkBKsUPL-fT-Pebx_qwCSQSJmC21k1wf8',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'eye-blink-86066.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'eye-blink-86066',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'eye-blink-86066.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '673417181328',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:673417181328:web:e6a33dc05e7be260aac015',
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-N23706GM87',
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL || 'https://eye-blink-86066-default-rtdb.firebaseio.com',
};

// Initialize Firebase App singleton
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth
let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: inMemoryPersistence,
  });
} catch {
  // If already initialized
  auth = (app as any).auth ? (app as any).auth() : initializeAuth(app);
}

// Initialize Cloud Firestore
const db = getFirestore(app);

// Initialize Realtime Database for presence
const rtdb = getDatabase(app);

export { app, auth, db, rtdb };
