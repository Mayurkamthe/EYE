import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Send, Eye, Delete, ArrowUp, CornerDownLeft } from 'lucide-react-native';
import { encodeToMorse } from '../morse/encoder';
import { decodeFromMorse } from '../morse/decoder';

interface MorseKeyboardProps {
  onSendMessage: (text: string, morseCode: string, inputMethod: 'manual' | 'blink') => Promise<boolean>;
  onOpenEyeMode: () => void;
  disabled?: boolean;
}

export const MorseKeyboard: React.FC<MorseKeyboardProps> = ({
  onSendMessage,
  onOpenEyeMode,
  disabled = false,
}) => {
  const [inputText, setInputText] = useState('');
  const [morseMode, setMorseMode] = useState(false);
  const [morseBuffer, setMorseBuffer] = useState('');

  // Clear at once, and put the draft back if sending fails
  const handleSend = async () => {
    if (morseMode) {
      const decoded = decodeFromMorse(morseBuffer);
      if (decoded.trim().length > 0) {
        const draft = morseBuffer;
        setMorseBuffer('');
        if (!(await onSendMessage(decoded.trim(), draft.trim(), 'manual'))) {
          setMorseBuffer((current) => current || draft);
        }
      }
    } else {
      if (inputText.trim().length > 0) {
        const morse = encodeToMorse(inputText.trim());
        const draft = inputText;
        setInputText('');
        if (!(await onSendMessage(draft.trim(), morse, 'manual'))) {
          setInputText((current) => current || draft);
        }
      }
    }
  };

  const handleAppendSymbol = (sym: '.' | '-' | ' ' | '/') => {
    setMorseBuffer((prev) => prev + sym);
  };

  const handleBackspaceMorse = () => {
    setMorseBuffer((prev) => (prev.length > 0 ? prev.slice(0, -1) : ''));
  };

  const decodedMorsePreview = morseMode ? decodeFromMorse(morseBuffer) : '';

  return (
    <View style={styles.container}>
      {morseMode && (
        <View style={styles.morseModeHeader}>
          <View style={styles.morsePreviewContainer}>
            <Text style={styles.morsePreviewLabel}>Morse Buffer:</Text>
            <Text style={styles.morseBufferText} numberOfLines={1}>
              {morseBuffer || 'Tap Dot or Dash...'}
            </Text>
            <Text style={styles.morseDecodedText} numberOfLines={1}>
              {decodedMorsePreview ? `Decoded: ${decodedMorsePreview}` : ''}
            </Text>
          </View>

          {/* Quick Morse Keypad */}
          <View style={styles.morseKeysRow}>
            <TouchableOpacity
              style={[styles.morseKey, styles.dotKey]}
              onPress={() => handleAppendSymbol('.')}
            >
              <Text style={styles.dotKeyText}>• DOT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.morseKey, styles.dashKey]}
              onPress={() => handleAppendSymbol('-')}
            >
              <Text style={styles.dashKeyText}>— DASH</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.morseKey, styles.letterGapKey]}
              onPress={() => handleAppendSymbol(' ')}
            >
              <Text style={styles.gapKeyText}>[SPACE]</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.morseKey, styles.bkspKey]}
              onPress={handleBackspaceMorse}
            >
              <Delete size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Main Bottom Bar */}
      <View style={styles.inputBar}>
        {/* Toggle to Eye Blink Camera Mode */}
        <TouchableOpacity
          style={styles.eyeBlinkButton}
          onPress={onOpenEyeMode}
          accessibilityLabel="Switch to Eye Blink Detection"
        >
          <Eye size={20} color="#008069" />
        </TouchableOpacity>

        {/* Toggle Manual Keyboard vs Morse Keypad */}
        <TouchableOpacity
          style={[styles.modeToggle, morseMode && styles.modeToggleActive]}
          onPress={() => setMorseMode(!morseMode)}
        >
          <Text style={[styles.modeToggleText, morseMode && styles.modeToggleTextActive]}>
            {morseMode ? 'Text' : '.-'}
          </Text>
        </TouchableOpacity>

        {/* Text Input (when not in raw Morse keypad mode) */}
        {!morseMode ? (
          <TextInput
            style={styles.input}
            placeholder="Type message or switch to Eye..."
            placeholderTextColor="#667781"
            value={inputText}
            onChangeText={setInputText}
            editable={!disabled}
            multiline={false}
            returnKeyType="send"
            onSubmitEditing={handleSend}
          />
        ) : (
          <View style={styles.morseActiveInputFiller}>
            <Text style={styles.morseActiveNotice}>Morse Pad Active</Text>
          </View>
        )}

        {/* Send Button */}
        <TouchableOpacity
          style={[
            styles.sendButton,
            ((!morseMode && inputText.trim().length === 0) ||
              (morseMode && morseBuffer.trim().length === 0) ||
              disabled) &&
              styles.sendButtonDisabled,
          ]}
          disabled={
            (!morseMode && inputText.trim().length === 0) ||
            (morseMode && morseBuffer.trim().length === 0) ||
            disabled
          }
          onPress={handleSend}
        >
          <Send size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F0F2F5',
    borderTopWidth: 1,
    borderTopColor: '#E9EDEF',
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  morseModeHeader: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  morsePreviewContainer: {
    marginBottom: 8,
  },
  morsePreviewLabel: {
    color: '#667781',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  morseBufferText: {
    color: '#008069',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'monospace',
    letterSpacing: 2,
    marginVertical: 2,
  },
  morseDecodedText: {
    color: '#111B21',
    fontSize: 14,
    fontWeight: '600',
  },
  morseKeysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  morseKey: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotKey: {
    backgroundColor: '#E9EDEF',
    borderWidth: 1,
    borderColor: '#008069',
  },
  dotKeyText: {
    color: '#008069',
    fontWeight: '700',
    fontSize: 13,
  },
  dashKey: {
    backgroundColor: '#E9EDEF',
    borderWidth: 1,
    borderColor: '#008069',
  },
  dashKeyText: {
    color: '#008069',
    fontWeight: '700',
    fontSize: 13,
  },
  letterGapKey: {
    backgroundColor: '#E9EDEF',
    borderWidth: 1,
    borderColor: '#8696A0',
  },
  gapKeyText: {
    color: '#667781',
    fontWeight: '700',
    fontSize: 11,
  },
  bkspKey: {
    flex: 0.7,
    backgroundColor: '#E9EDEF',
    borderWidth: 1,
    borderColor: '#FDE7E7',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyeBlinkButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E9EDEF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  modeToggle: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  modeToggleActive: {
    borderColor: '#008069',
    backgroundColor: '#E9EDEF',
  },
  modeToggleText: {
    color: '#667781',
    fontWeight: '700',
    fontSize: 12,
  },
  modeToggleTextActive: {
    color: '#008069',
  },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#111B21',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  morseActiveInputFiller: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  morseActiveNotice: {
    color: '#667781',
    fontSize: 13,
    fontStyle: 'italic',
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#008069',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#D1D7DB',
    opacity: 0.5,
  },
});

