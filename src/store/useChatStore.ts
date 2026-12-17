import { create } from 'zustand';
import { ChatMessage, ChatSession, MessageInputMethod, UserProfile } from '../types';
import {
  getContacts,
  getOrCreateChat,
  sendMessage,
  subscribeToMessages,
  subscribeToUserChats,
} from '../firebase/firestore';
import { getUserProfile } from '../firebase/auth';

interface ChatStoreState {
  activeChat: ChatSession | null;
  activeRecipient: UserProfile | null;
  messages: ChatMessage[];
  userChats: ChatSession[];
  contacts: UserProfile[];
  isLoadingChats: boolean;
  isLoadingMessages: boolean;
  isSending: boolean;
  searchFilter: string;

  // Actions
  fetchContacts: (currentUid: string, query?: string) => Promise<void>;
  setSearchFilter: (query: string) => void;
  openChatWithUser: (currentUser: UserProfile, targetUser: UserProfile) => Promise<string>;
  openChatById: (chatId: string, currentUid: string) => Promise<void>;
  subscribeActiveMessages: (chatId: string, currentUid: string) => () => void;
  subscribeUserConversations: (currentUid: string) => () => void;
  sendChatMessage: (text: string, morseCode?: string, inputMethod?: MessageInputMethod) => Promise<void>;
  clearActiveChat: () => void;
  reset: () => void;
}

export const useChatStore = create<ChatStoreState>((set, get) => ({
  activeChat: null,
  activeRecipient: null,
  messages: [],
  userChats: [],
  contacts: [],
  isLoadingChats: false,
  isLoadingMessages: false,
  isSending: false,
  searchFilter: '',

  setSearchFilter: (query) => set({ searchFilter: query }),

  fetchContacts: async (currentUid, query) => {
    try {
      const list = await getContacts(currentUid, query);
      set({ contacts: list });
    } catch (e) {
      console.error('Failed to fetch contacts:', e);
    }
  },

  openChatWithUser: async (currentUser, targetUser) => {
    set({ isLoadingMessages: true, activeRecipient: targetUser });
    const chat = await getOrCreateChat(currentUser, targetUser);
    set({ activeChat: chat, isLoadingMessages: false });
    return chat.id;
  },

  openChatById: async (chatId, currentUid) => {
    set({ isLoadingMessages: true });
    // Determine the other participant from the chatId or existing userChats
    const state = get();
    let chat = state.userChats.find((c) => c.id === chatId);

    if (chat) {
      set({ activeChat: chat });
      const otherUid = chat.participants.find((uid) => uid !== currentUid);
      if (otherUid) {
        const profile = await getUserProfile(otherUid);
        if (profile) set({ activeRecipient: profile });
      }
    } else {
      // ChatId is composed of uid1_uid2
      const parts = chatId.split('_');
      const otherUid = parts.find((p) => p !== currentUid);
      if (otherUid) {
        const profile = await getUserProfile(otherUid);
        if (profile) set({ activeRecipient: profile });
      }
      set({
        activeChat: {
          id: chatId,
          participants: parts,
          updatedAt: Date.now(),
        },
      });
    }
    set({ isLoadingMessages: false });
  },

  subscribeActiveMessages: (chatId, currentUid) => {
    return subscribeToMessages(chatId, currentUid, (messages) => {
      set({ messages, isLoadingMessages: false });
    });
  },

  subscribeUserConversations: (currentUid) => {
    set({ isLoadingChats: true });
    return subscribeToUserChats(currentUid, (userChats) => {
      set({ userChats, isLoadingChats: false });
    });
  },

  sendChatMessage: async (text, morseCode, inputMethod = 'blink') => {
    const { activeChat, activeRecipient } = get();
    if (!activeChat || !activeRecipient) {
      throw new Error('No active conversation selected to send message');
    }

    const currentSenderId = activeChat.participants.find((uid) => uid !== activeRecipient.uid);
    if (!currentSenderId) {
      throw new Error('Sender identity not resolved');
    }

    set({ isSending: true });
    try {
      await sendMessage(
        activeChat.id,
        currentSenderId,
        activeRecipient.uid,
        text,
        morseCode,
        inputMethod
      );
    } finally {
      set({ isSending: false });
    }
  },

  reset: () =>
    set({
      activeChat: null,
      activeRecipient: null,
      messages: [],
      userChats: [],
      contacts: [],
      searchFilter: '',
    }),

  clearActiveChat: () => {
    set({ activeChat: null, activeRecipient: null, messages: [] });
  },
}));

