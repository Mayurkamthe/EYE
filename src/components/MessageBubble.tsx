import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ChatMessage } from '../types';
import { Eye, Keyboard, Check, CheckCheck } from 'lucide-react-native';

interface MessageBubbleProps {
  message: ChatMessage;
  isCurrentUser: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isCurrentUser }) => {
  const formattedTime = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <View
      style={[
        styles.container,
        isCurrentUser ? styles.currentUserContainer : styles.otherUserContainer,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isCurrentUser ? styles.currentUserBubble : styles.otherUserBubble,
        ]}
      >
        {/* Input Method Badge (Eye Blink vs Manual) */}
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.methodBadge,
              message.inputMethod === 'blink' ? styles.blinkBadge : styles.manualBadge,
            ]}
          >
            {message.inputMethod === 'blink' ? (
              <Eye size={12} color="#22D3EE" />
            ) : (
              <Keyboard size={12} color="#94A3B8" />
            )}
            <Text
              style={[
                styles.methodText,
                { color: message.inputMethod === 'blink' ? '#22D3EE' : '#94A3B8' },
              ]}
            >
              {message.inputMethod === 'blink' ? 'Eye Blink' : 'Manual'}
            </Text>
          </View>
        </View>

        {/* Message Decoded Text */}
        <Text style={styles.messageText}>{message.text}</Text>

        {/* Optional Morse Code Representation */}
        {message.morseCode ? (
          <View style={styles.morseCodeContainer}>
            <Text style={styles.morseCodeText}>{message.morseCode}</Text>
          </View>
        ) : null}

        {/* Footer: Timestamp and Sent/Read status */}
        <View style={styles.footerRow}>
          <Text style={styles.timeText}>{formattedTime}</Text>

          {isCurrentUser && (
            <View style={styles.statusIcon}>
              {message.status === 'read' ? (
                <CheckCheck size={14} color="#22D3EE" />
              ) : message.status === 'delivered' ? (
                <CheckCheck size={14} color="#94A3B8" />
              ) : (
                <Check size={14} color="#94A3B8" />
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    paddingHorizontal: 12,
    flexDirection: 'row',
  },
  currentUserContainer: {
    justifyContent: 'flex-end',
  },
  otherUserContainer: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  currentUserBubble: {
    backgroundColor: '#1E293B',
    borderTopRightRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.4)',
  },
  otherUserBubble: {
    backgroundColor: '#151D32',
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  methodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  blinkBadge: {
    backgroundColor: 'rgba(34, 211, 238, 0.12)',
  },
  manualBadge: {
    backgroundColor: 'rgba(148, 163, 184, 0.1)',
  },
  methodText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  messageText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
  morseCodeContainer: {
    backgroundColor: 'rgba(11, 16, 32, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  morseCodeText: {
    color: '#22D3EE',
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 6,
    gap: 4,
  },
  timeText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '500',
  },
  statusIcon: {
    marginLeft: 2,
  },
});

