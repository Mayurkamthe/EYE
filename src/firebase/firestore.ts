import {
  collection,
  doc,
  setDoc,
  addDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { db } from './config';
import { ChatMessage, ChatSession, MessageInputMethod, UserProfile } from '../types';

/**
 * Generates a deterministic 1-to-1 chat ID from two user IDs
 */
export function getChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

/**
 * Search or list registered contacts in the app (excluding current user)
 */
export async function getContacts(currentUid: string, searchQuery?: string): Promise<UserProfile[]> {
  try {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, limit(50));
    const querySnapshot = await getDocs(q);

    const contacts: UserProfile[] = [];
    querySnapshot.forEach((docSnap) => {
      if (docSnap.id !== currentUid) {
        const data = docSnap.data() as UserProfile;
        if (
          !searchQuery ||
          data.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          data.email?.toLowerCase().includes(searchQuery.toLowerCase())
        ) {
          contacts.push(data);
        }
      }
    });

    return contacts;
  } catch (error) {
    console.error('Error fetching contacts:', error);
    return [];
  }
}

/**
 * Creates or retrieves a 1-to-1 chat session between two users
 */
export async function getOrCreateChat(
  currentUser: UserProfile,
  targetUser: UserProfile
): Promise<ChatSession> {
  const chatId = getChatId(currentUser.uid, targetUser.uid);
  const chatDocRef = doc(db, 'chats', chatId);
  const chatSnap = await getDoc(chatDocRef);

  if (chatSnap.exists()) {
    return { id: chatSnap.id, ...(chatSnap.data() as Omit<ChatSession, 'id'>) };
  }

  const newChat: Omit<ChatSession, 'id'> = {
    participants: [currentUser.uid, targetUser.uid],
    participantDetails: {
      [currentUser.uid]: {
        displayName: currentUser.displayName,
        email: currentUser.email,
      },
      [targetUser.uid]: {
        displayName: targetUser.displayName,
        email: targetUser.email,
      },
    },
    updatedAt: Date.now(),
  };

  await setDoc(chatDocRef, newChat);

  return { id: chatId, ...newChat };
}

/**
 * Send a message into chats/{chatId}/messages
 */
export async function sendMessage(
  chatId: string,
  senderId: string,
  receiverId: string,
  text: string,
  morseCode?: string,
  inputMethod: MessageInputMethod = 'blink'
): Promise<string> {
  if (!text || text.trim().length === 0) {
    throw new Error('Message text cannot be empty');
  }

  const messagesRef = collection(db, 'chats', chatId, 'messages');
  const messageData: Omit<ChatMessage, 'id'> = {
    chatId,
    senderId,
    receiverId,
    text: text.trim(),
    morseCode: morseCode || '',
    inputMethod,
    createdAt: Date.now(),
    status: 'sent',
  };

  const docRef = await addDoc(messagesRef, messageData);

  // Update chat metadata
  const chatRef = doc(db, 'chats', chatId);
  // The message is already saved, so a preview failure must not report it as unsent
  await updateDoc(chatRef, {
    lastMessage: {
      text: text.trim(),
      createdAt: messageData.createdAt,
      senderId,
    },
    updatedAt: Date.now(),
  }).catch((err) => console.warn('Failed to update chat preview:', err));

  return docRef.id;
}

/**
 * Subscribe in real time to messages within a chat
 */
export function subscribeToMessages(
  chatId: string,
  currentUid: string,
  callback: (messages: ChatMessage[]) => void
) {
  const messagesRef = collection(db, 'chats', chatId, 'messages');
  const q = query(messagesRef, orderBy('createdAt', 'desc'), limit(100));

  return onSnapshot(q, (snapshot) => {
    const messages: ChatMessage[] = [];
    snapshot.forEach((docSnap) => {
      const msg = { id: docSnap.id, ...(docSnap.data() as Omit<ChatMessage, 'id'>) };
      messages.push(msg);

      // Auto-mark received messages as read
      if (msg.receiverId === currentUid && msg.status !== 'read') {
        const msgDocRef = doc(db, 'chats', chatId, 'messages', docSnap.id);
        updateDoc(msgDocRef, { status: 'read' }).catch(() => {});
      }
    });

    // Queried newest first so the limit keeps recent messages; show oldest first
    callback(messages.reverse());
  });
}

/**
 * Subscribe to all active chats for a user
 */
export function subscribeToUserChats(
  currentUid: string,
  callback: (chats: ChatSession[]) => void
) {
  const chatsRef = collection(db, 'chats');
  const q = query(
    chatsRef,
    where('participants', 'array-contains', currentUid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const chats: ChatSession[] = [];
      snapshot.forEach((docSnap) => {
        chats.push({ id: docSnap.id, ...(docSnap.data() as Omit<ChatSession, 'id'>) });
      });
      // Sort in memory by updatedAt descending (eliminates the need for a Firestore composite index)
      chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      callback(chats);
    },
    (error) => {
      console.error('Error subscribing to chats:', error);
      callback([]);
    }
  );
}

