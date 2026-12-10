"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.encodeToMorse = encodeToMorse;
exports.isValidMorse = isValidMorse;
const morseMap_1 = require("./morseMap");
/**
 * Encodes plain text string into Morse code.
 * Words are separated by ' / ' and letters by ' '.
 *
 * Example:
 * "HELLO WORLD" -> ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."
 */
function encodeToMorse(text) {
    if (!text || text.trim().length === 0) {
        return '';
    }
    const words = text.toUpperCase().trim().split(/\s+/);
    return words
        .map((word) => {
        const letters = word.split('');
        return letters
            .map((char) => morseMap_1.CHAR_TO_MORSE[char] || '?')
            .join(' ');
    })
        .join(' / ');
}
/**
 * Checks if a string contains valid Morse characters (dots, dashes, spaces, slashes)
 */
function isValidMorse(morse) {
    return /^[.\-\s\/]+$/.test(morse);
}
