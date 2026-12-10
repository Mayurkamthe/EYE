import { CHAR_TO_MORSE } from './morseMap';

/**
 * Encodes plain text string into Morse code.
 * Words are separated by ' / ' and letters by ' '.
 * 
 * Example:
 * "HELLO WORLD" -> ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."
 */
export function encodeToMorse(text: string): string {
  if (!text || text.trim().length === 0) {
    return '';
  }

  const words = text.toUpperCase().trim().split(/\s+/);

  return words
    .map((word) => {
      const letters = word.split('');
      return letters
        .map((char) => CHAR_TO_MORSE[char] || '?')
        .join(' ');
    })
    .join(' / ');
}

/**
 * Checks if a string contains valid Morse characters (dots, dashes, spaces, slashes)
 */
export function isValidMorse(morse: string): boolean {
  return /^[.\-\s\/]+$/.test(morse);
}

