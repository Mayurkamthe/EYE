/**
 * International Morse Code Dictionary & Reverse Lookup
 */

export const CHAR_TO_MORSE: Record<string, string> = {
  // Letters A-Z
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',

  // Numbers 0-9
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',

  // Punctuation
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  '!': '-.-.--',
  '-': '-....-',
  '/': '-..-.',
  '@': '.--.-.',
  ' ': '/', // Word separator represented as slash or space
};

// Create fast reverse lookup table: Morse -> Character
export const MORSE_TO_CHAR: Record<string, string> = {};

Object.entries(CHAR_TO_MORSE).forEach(([char, code]) => {
  MORSE_TO_CHAR[code] = char;
});

// Special control symbols for Morse communication
export const CONTROL_CODES = {
  BACKSPACE: '........', // 8 dots standard radio error/backspace
  CLEAR: '.-.-.',        // End of transmission / clear
  WORD_SEPARATOR: '/',
  LETTER_SEPARATOR: ' ',
};

// Also map 4 dashes or 8 dots to backspace for easier user input
MORSE_TO_CHAR['........'] = '[BKSP]';
MORSE_TO_CHAR['..--'] = '[BKSP]';
MORSE_TO_CHAR['----'] = '[CLEAR]';
MORSE_TO_CHAR[CONTROL_CODES.CLEAR] = '[CLEAR]';

