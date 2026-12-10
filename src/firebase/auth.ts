import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  User,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './config';
import { UserProfile } from '../types';

/**
 * Register user with email, password and display name
 */
export async function registerWithEmail(
  email: string,
  pass: string,
  displayName: string
): Promise<UserProfile> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), pass);
  const user = credential.user;

  // Update auth display name
  await updateProfile(user, { displayName: displayName.trim() });

  // Store user document in Firestore users/{uid}
  const userProfile: UserProfile = {
    uid: user.uid,
    email: user.email || email.trim(),
    displayName: displayName.trim() || email.split('@')[0],
    isOnline: true,
    lastSeen: Date.now(),
    createdAt: Date.now(),
  };

  await setDoc(doc(db, 'users', user.uid), userProfile);

  return userProfile;
}

/**
 * Sign in user with email and password
 */
export async function loginWithEmail(email: string, pass: string): Promise<UserProfile> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), pass);
  const user = credential.user;

  // Fetch or create profile
  const userDocRef = doc(db, 'users', user.uid);
  const userDoc = await getDoc(userDocRef);

  if (userDoc.exists()) {
    const profile = userDoc.data() as UserProfile;
    await updateDoc(userDocRef, { isOnline: true, lastSeen: Date.now() });
    return profile;
  } else {
    const newProfile: UserProfile = {
      uid: user.uid,
      email: user.email || email.trim(),
      displayName: user.displayName || email.split('@')[0],
      isOnline: true,
      lastSeen: Date.now(),
      createdAt: Date.now(),
    };
    await setDoc(userDocRef, newProfile);
    return newProfile;
  }
}

/**
 * Sign out user and mark offline
 */
export async function logoutUser(): Promise<void> {
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        isOnline: false,
        lastSeen: Date.now(),
      });
    } catch {
      // Ignore if offline
    }
  }
  await fbSignOut(auth);
}

/**
 * Get user profile by uid
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const docSnap = await getDoc(doc(db, 'users', uid));
    if (docSnap.exists()) {
      return docSnap.data() as UserProfile;
    }
    return null;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }
}

/**
 * Subscribe to auth state changes
 */
export function subscribeToAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

