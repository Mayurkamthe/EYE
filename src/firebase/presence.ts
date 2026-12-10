import { ref, onValue, set, onDisconnect, serverTimestamp } from 'firebase/database';
import { rtdb } from './config';

/**
 * Manages user presence using Firebase Realtime Database
 */
export function setupPresence(uid: string) {
  if (!uid) return () => {};

  const userStatusDatabaseRef = ref(rtdb, `/status/${uid}`);
  const connectedRef = ref(rtdb, '.info/connected');

  const unsubscribe = onValue(connectedRef, (snapshot) => {
    if (snapshot.val() === false) {
      return;
    }

    onDisconnect(userStatusDatabaseRef)
      .set({
        state: 'offline',
        lastChanged: serverTimestamp(),
      })
      .then(() => {
        set(userStatusDatabaseRef, {
          state: 'online',
          lastChanged: serverTimestamp(),
        });
      })
      .catch((err) => {
        console.warn('Presence setup warning:', err);
      });
  });

  return () => {
    unsubscribe();
    set(userStatusDatabaseRef, {
      state: 'offline',
      lastChanged: serverTimestamp(),
    }).catch(() => {});
  };
}

/**
 * Subscribe to another user's online presence
 */
export function subscribeToUserPresence(
  uid: string,
  callback: (isOnline: boolean, lastChanged?: number) => void
) {
  const statusRef = ref(rtdb, `/status/${uid}`);
  return onValue(statusRef, (snapshot) => {
    const data = snapshot.val();
    if (data && data.state === 'online') {
      callback(true, data.lastChanged);
    } else {
      callback(false, data?.lastChanged);
    }
  });
}

