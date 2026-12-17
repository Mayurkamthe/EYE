import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Alert, Modal, Text, TouchableOpacity, FlatList } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { EyeDetection } from '../src/camera/EyeDetection';
import { useChatStore } from '../src/store/useChatStore';
import { useAuthStore } from '../src/store/useAuthStore';
import { useBlinkStore } from '../src/store/useBlinkStore';
import { ContactCard } from '../src/components/ContactCard';
import { UserProfile } from '../src/types';
import { Check } from 'lucide-react-native';

export default function EyeDetectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ chatId?: string; recipientId?: string; calibrate?: string }>();
  const { user } = useAuthStore();
  const {
    activeRecipient,
    activeChat,
    sendChatMessage,
    contacts,
    fetchContacts,
    openChatWithUser,
    openChatById,
  } = useChatStore();

  const { initializeDetector, startCommunication, stopCommunication } = useBlinkStore();

  const [pickerVisible, setPickerVisible] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const hasAutoStarted = useRef(false);

  // ─── AUTO-INITIALIZE on mount ───────────────────────────────────────
  useEffect(() => {
    // 1) Initialize the blink detector engine immediately
    initializeDetector();

    // 2) If a chatId was passed via route params, auto-open it
    if (params.chatId && user) {
      openChatById(params.chatId, user.uid);
    }

    // 3) Cleanup: stop communication when leaving the screen
    return () => {
      stopCommunication();
      useBlinkStore.getState().cancelCalibration();
      useBlinkStore.setState({ faceDetected: false, calibrationError: null });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── AUTO-START communication once camera is ready ──────────────────
  // We wait until we have an active chat + recipient, then auto-start
  useEffect(() => {
    if (hasAutoStarted.current) return;

    if (activeChat && activeRecipient) {
      // Small delay to let camera preview finish loading
      const timer = setTimeout(() => {
        startCommunication();
        hasAutoStarted.current = true;
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [activeChat, activeRecipient, startCommunication]);

  // ─── AUTO-SHOW contact picker if no active chat ─────────────────────
  useEffect(() => {
    if (!activeChat && !activeRecipient && user && !params.chatId && !params.calibrate) {
      // No conversation selected — fetch contacts and show picker
      fetchContacts(user.uid).then(() => {
        setPickerVisible(true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Send message handler ──────────────────────────────────────────
  const handleSendMessage = useCallback(
    async (text: string, morseCode: string) => {
      if (!activeChat || !activeRecipient) {
        // Prompt user to pick a contact first
        if (user) {
          await fetchContacts(user.uid);
          setPickerVisible(true);
        }
        return false;
      }

      try {
        await sendChatMessage(text, morseCode, 'blink');
        setSuccessToast(`Message sent to ${activeRecipient.displayName}!`);
        setTimeout(() => setSuccessToast(null), 3000);
        return true;
      } catch (err: any) {
        Alert.alert('Send Error', err.message || 'Failed to send message via Firebase');
        return false;
      }
    },
    [activeChat, activeRecipient, user, fetchContacts, sendChatMessage],
  );

  // ─── Recipient selection from picker ───────────────────────────────
  const handleSelectRecipient = useCallback(
    async (contact: UserProfile) => {
      if (!user) return;
      await openChatWithUser(user, contact);
      setPickerVisible(false);
      // Communication will auto-start via the useEffect above
    },
    [user, openChatWithUser],
  );

  return (
    <View style={styles.container}>
      {/* Eye Detection Camera & Morse Terminal View */}
      <EyeDetection
        onSendMessage={handleSendMessage}
        recipientName={activeRecipient?.displayName}
        autoStart={!params.calibrate}
        autoCalibrate={!!params.calibrate}
      />

      {/* Success Notification Toast */}
      {successToast && (
        <View style={styles.toast}>
          <Check size={18} color="#22C55E" />
          <Text style={styles.toastText}>{successToast}</Text>
        </View>
      )}

      {/* Recipient Picker Modal if no conversation is currently selected */}
      <Modal visible={pickerVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Recipient</Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <Text style={styles.closeBtn}>Close</Text>
              </TouchableOpacity>
            </View>

            {contacts.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  No contacts found. Add contacts from the Contacts screen first.
                </Text>
                <TouchableOpacity
                  style={styles.goContactsBtn}
                  onPress={() => {
                    setPickerVisible(false);
                    router.push('/contacts');
                  }}
                >
                  <Text style={styles.goContactsBtnText}>Go to Contacts</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={contacts}
                keyExtractor={(item) => item.uid}
                renderItem={({ item }) => (
                  <ContactCard
                    contact={item}
                    onPress={() => handleSelectRecipient(item)}
                  />
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  toast: {
    position: 'absolute',
    top: 50,
    alignSelf: 'center',
    backgroundColor: '#F0F2F5',
    borderWidth: 1,
    borderColor: '#22C55E',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    zIndex: 99,
  },
  toastText: {
    color: '#111B21',
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#F0F2F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#111B21',
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    color: '#008069',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    color: '#667781',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  goContactsBtn: {
    backgroundColor: '#008069',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  goContactsBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
