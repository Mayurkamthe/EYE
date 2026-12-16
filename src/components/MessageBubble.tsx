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
              <Eye size={12} color="#00A884" />
            ) : (
              <Keyboard size={12} color="#8696A0" />
            )}
            <Text
              style={[
                styles.methodText,
                { color: message.inputMethod === 'blink' ? '#00A884' : '#8696A0' },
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
                <CheckCheck size={14} color="#53BDEB" />
              ) : message.status === 'delivered' ? (
                <CheckCheck size={14} color="#8696A0" />
              ) : (
                <Check size={14} color="#8696A0" />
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
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  currentUserBubble: {
    backgroundColor: '#005C4B',
    borderTopRightRadius: 4,
  },
  otherUserBubble: {
    backgroundColor: '#1F2C34',
    borderTopLeftRadius: 4,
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
    backgroundColor: '#222D34',
  },
  manualBadge: {
    backgroundColor: '#222D34',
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
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#222D34',
  },
  morseCodeText: {
    color: '#E9EDEF',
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
    color: '#AEBAC1',
    fontSize: 10,
    fontWeight: '500',
  },
  statusIcon: {
    marginLeft: 2,
  },
});

