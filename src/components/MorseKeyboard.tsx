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
  onSendMessage: (text: string, morseCode: string, inputMethod: 'manual' | 'blink') => void;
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

  const handleSend = () => {
    if (morseMode) {
      const decoded = decodeFromMorse(morseBuffer);
      if (decoded.trim().length > 0) {
        onSendMessage(decoded.trim(), morseBuffer.trim(), 'manual');
        setMorseBuffer('');
      }
    } else {
      if (inputText.trim().length > 0) {
        const morse = encodeToMorse(inputText.trim());
        onSendMessage(inputText.trim(), morse, 'manual');
        setInputText('');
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
          <Eye size={20} color="#00A884" />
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
            placeholderTextColor="#8696A0"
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
          <Send size={18} color="#0B141A" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1F2C34',
    borderTopWidth: 1,
    borderTopColor: '#222D34',
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  morseModeHeader: {
    backgroundColor: '#0B141A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#222D34',
  },
  morsePreviewContainer: {
    marginBottom: 8,
  },
  morsePreviewLabel: {
    color: '#8696A0',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  morseBufferText: {
    color: '#00A884',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'monospace',
    letterSpacing: 2,
    marginVertical: 2,
  },
  morseDecodedText: {
    color: '#FFFFFF',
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
    backgroundColor: '#222D34',
    borderWidth: 1,
    borderColor: '#00A884',
  },
  dotKeyText: {
    color: '#00A884',
    fontWeight: '700',
    fontSize: 13,
  },
  dashKey: {
    backgroundColor: '#222D34',
    borderWidth: 1,
    borderColor: '#00A884',
  },
  dashKeyText: {
    color: '#00A884',
    fontWeight: '700',
    fontSize: 13,
  },
  letterGapKey: {
    backgroundColor: '#2A3942',
    borderWidth: 1,
    borderColor: '#667781',
  },
  gapKeyText: {
    color: '#8696A0',
    fontWeight: '700',
    fontSize: 11,
  },
  bkspKey: {
    flex: 0.7,
    backgroundColor: '#2A3942',
    borderWidth: 1,
    borderColor: '#2E1D1D',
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
    backgroundColor: '#222D34',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#222D34',
  },
  modeToggle: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#0B141A',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#222D34',
  },
  modeToggleActive: {
    borderColor: '#00A884',
    backgroundColor: '#222D34',
  },
  modeToggleText: {
    color: '#8696A0',
    fontWeight: '700',
    fontSize: 12,
  },
  modeToggleTextActive: {
    color: '#00A884',
  },
  input: {
    flex: 1,
    backgroundColor: '#0B141A',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#222D34',
  },
  morseActiveInputFiller: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  morseActiveNotice: {
    color: '#8696A0',
    fontSize: 13,
    fontStyle: 'italic',
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#00A884',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#3B4A54',
    opacity: 0.5,
  },
});

