import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useChatStore } from '../../src/store/useChatStore';
import { MessageBubble } from '../../src/components/MessageBubble';
import { MorseKeyboard } from '../../src/components/MorseKeyboard';
import { subscribeToUserPresence } from '../../src/firebase/presence';
import { Eye, ArrowLeft, Circle } from 'lucide-react-native';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    activeRecipient,
    messages,
    isLoadingMessages,
    openChatById,
    subscribeActiveMessages,
    sendChatMessage,
  } = useChatStore();

  const [recipientOnline, setRecipientOnline] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!id || !user) return;

    openChatById(id, user.uid);
    const unsubscribeMessages = subscribeActiveMessages(id, user.uid);

    return () => {
      unsubscribeMessages();
    };
  }, [id, user]);

  // Track recipient real-time presence
  useEffect(() => {
    if (!activeRecipient) return;

    const unsubscribePresence = subscribeToUserPresence(
      activeRecipient.uid,
      (isOnline) => {
        setRecipientOnline(isOnline);
      }
    );

    return () => {
      unsubscribePresence();
    };
  }, [activeRecipient]);

  // Auto-scroll on new message
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleSendMessage = async (
    text: string,
    morseCode: string,
    inputMethod: 'manual' | 'blink'
  ) => {
    try {
      await sendChatMessage(text, morseCode, inputMethod);
      return true;
    } catch (err: any) {
      console.error('Failed to send message:', err);
      Alert.alert('Message not sent', err.message || 'Please try again.');
      return false;
    }
  };

  const handleOpenEyeMode = () => {
    router.push({ pathname: '/eye-detection', params: { chatId: id } });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: '#008069' },
          headerTintColor: '#FFFFFF',
          headerTitle: () => (
            <View style={styles.headerTitleContainer}>
              <Text style={styles.recipientName} numberOfLines={1}>
                {activeRecipient?.displayName || 'Chat'}
              </Text>
              <View style={styles.presenceRow}>
                <View
                  style={[
                    styles.presenceDot,
                    { backgroundColor: recipientOnline ? '#22C55E' : '#667781' },
                  ]}
                />
                <Text style={styles.presenceText}>
                  {recipientOnline ? 'Online' : 'Offline'}
                </Text>
              </View>
            </View>
          ),
          headerRight: () => (
            <TouchableOpacity
              style={styles.eyeModeHeaderButton}
              onPress={handleOpenEyeMode}
              activeOpacity={0.7}
            >
              <Eye size={18} color="#FFFFFF" />
              <Text style={styles.eyeModeHeaderText}>Eye Mode</Text>
            </TouchableOpacity>
          ),
        }}
      />

      {/* Messages List Area */}
      {isLoadingMessages ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#008069" />
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Eye size={36} color="#008069" />
          </View>
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptySubtitle}>
            Use your camera to blink messages in Morse code, or type below with the keyboard.
          </Text>
          <TouchableOpacity style={styles.startBlinkButton} onPress={handleOpenEyeMode}>
            <Eye size={18} color="#FFFFFF" />
            <Text style={styles.startBlinkButtonText}>Open Eye Blink Mode</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              isCurrentUser={item.senderId === user?.uid}
            />
          )}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Bottom Input Controls (Manual text + Quick Morse keypad fallback) */}
      <MorseKeyboard
        onSendMessage={handleSendMessage}
        onOpenEyeMode={handleOpenEyeMode}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EFEAE2',
  },
  headerTitleContainer: {
    justifyContent: 'center',
  },
  recipientName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  presenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  presenceDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  presenceText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  eyeModeHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  eyeModeHeaderText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0F2F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#111B21',
    fontSize: 19,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: '#667781',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  startBlinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#008069',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  startBlinkButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  messagesList: {
    paddingVertical: 14,
  },
});

