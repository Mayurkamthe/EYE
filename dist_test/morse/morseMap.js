"use strict";
/**
 * International Morse Code Dictionary & Reverse Lookup
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTROL_CODES = exports.MORSE_TO_CHAR = exports.CHAR_TO_MORSE = void 0;
exports.CHAR_TO_MORSE = {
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
exports.MORSE_TO_CHAR = {};
Object.entries(exports.CHAR_TO_MORSE).forEach(([char, code]) => {
    exports.MORSE_TO_CHAR[code] = char;
});
// Special control symbols for Morse communication
exports.CONTROL_CODES = {
    BACKSPACE: '........', // 8 dots standard radio error/backspace
    CLEAR: '.-.-.', // End of transmission / clear
    WORD_SEPARATOR: '/',
    LETTER_SEPARATOR: ' ',
};
// Also map 4 dashes or 8 dots to backspace for easier user input
exports.MORSE_TO_CHAR['........'] = '[BKSP]';
exports.MORSE_TO_CHAR['..--'] = '[BKSP]';
exports.MORSE_TO_CHAR['----'] = '[CLEAR]';
exports.MORSE_TO_CHAR[exports.CONTROL_CODES.CLEAR] = '[CLEAR]';
