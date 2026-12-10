import { CHAR_TO_MORSE, MORSE_TO_CHAR } from '../src/morse/morseMap';
import { encodeToMorse } from '../src/morse/encoder';
import { decodeFromMorse, decodeSingleLetter } from '../src/morse/decoder';
import { BlinkDetector } from '../src/morse/blinkDetector';
import { DEFAULT_SETTINGS } from '../src/store/useSettingsStore';

describe('Morse Code Engine Tests', () => {
  test('Single character mapping and decoding', () => {
    expect(CHAR_TO_MORSE['H']).toBe('....');
    expect(CHAR_TO_MORSE['E']).toBe('.');
    expect(CHAR_TO_MORSE['L']).toBe('.-..');
    expect(CHAR_TO_MORSE['O']).toBe('---');

    expect(MORSE_TO_CHAR['....']).toBe('H');
    expect(MORSE_TO_CHAR['.']).toBe('E');
    expect(decodeSingleLetter('....')).toBe('H');
    expect(decodeSingleLetter('---')).toBe('O');
  });

  test('Text encoding to Morse', () => {
    const text = 'HELLO WORLD';
    const encoded = encodeToMorse(text);
    expect(encoded).toBe('.... . .-.. .-.. --- / .-- --- .-. .-.. -..');
  });

  test('Morse decoding to plain text', () => {
    const morse = '.... . .-.. .-.. --- / .-- --- .-. .-.. -..';
    const decoded = decodeFromMorse(morse);
    expect(decoded).toBe('HELLO WORLD');
  });

  test('Control codes: Backspace and Clear', () => {
    // Backspace removes preceding character
    const morseWithBksp = '.... . .-.. .-.. --- ........'; // HELLO + [BKSP]
    const decoded = decodeFromMorse(morseWithBksp);
    expect(decoded).toBe('HELL');

    // Clear empties message
    const morseWithClear = '.... . .-.. .-.. --- ----';
    const cleared = decodeFromMorse(morseWithClear);
    expect(cleared).toBe('');
  });
});

describe('BlinkDetector State Machine Tests', () => {
  jest.useFakeTimers();

  test('Intentional Short Blink generates Dot (.)', () => {
    let detectedSymbol: string | null = null;
    let detectedType: string = '';

    const detector = new BlinkDetector(DEFAULT_SETTINGS, {
      onBlinkDetected: (type, duration, symbol) => {
        detectedType = type;
        detectedSymbol = symbol;
      },
    });

    detector.startCommunication();

    const t0 = 1000;
    // Eyes close
    detector.processFrame(0.12, t0, true);
    // Eyes open after 250ms (valid short blink range: 100-350ms)
    detector.processFrame(0.32, t0 + 250, true);

    expect(detectedType).toBe('short');
    expect(detectedSymbol).toBe('.');
    expect(detector.getCurrentMorse()).toBe('.');
  });

  test('Intentional Long Blink generates Dash (-)', () => {
    let detectedSymbol: string | null = null;
    let detectedType: string = '';

    const detector = new BlinkDetector(DEFAULT_SETTINGS, {
      onBlinkDetected: (type, duration, symbol) => {
        detectedType = type;
        detectedSymbol = symbol;
      },
    });

    detector.startCommunication();

    const t0 = 1000;
    // Eyes close
    detector.processFrame(0.12, t0, true);
    // Eyes open after 700ms (valid long blink range: 500-1200ms)
    detector.processFrame(0.32, t0 + 700, true);

    expect(detectedType).toBe('long');
    expect(detectedSymbol).toBe('-');
    expect(detector.getCurrentMorse()).toBe('-');
  });

  test('Involuntary flutter (< 100ms) is ignored', () => {
    let detectedType: string = '';

    const detector = new BlinkDetector(DEFAULT_SETTINGS, {
      onBlinkDetected: (type) => {
        detectedType = type;
      },
    });

    detector.startCommunication();

    const t0 = 1000;
    detector.processFrame(0.12, t0, true);
    detector.processFrame(0.32, t0 + 50, true); // 50ms flutter

    expect(detectedType).toBe('ignored');
    expect(detector.getCurrentMorse()).toBe('');
  });

  test('Letter finalization timer decodes Morse to letter', () => {
    let finalizedChar = '';

    const detector = new BlinkDetector(DEFAULT_SETTINGS, {
      onLetterFinalized: (code, char) => {
        finalizedChar = char;
      },
    });

    detector.startCommunication();

    // Blink 'E' = '.' (one short blink 200ms)
    detector.processFrame(0.12, 1000, true);
    detector.processFrame(0.32, 1200, true);

    expect(detector.getCurrentMorse()).toBe('.');

    // Advance timer by letterGapTimeout (800ms)
    jest.advanceTimersByTime(850);

    expect(finalizedChar).toBe('E');
    expect(detector.getDecodedText()).toBe('E');
    expect(detector.getCurrentMorse()).toBe('');
  });
});

