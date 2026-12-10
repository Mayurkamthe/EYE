"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decodeFromMorse = decodeFromMorse;
exports.decodeSingleLetter = decodeSingleLetter;
const morseMap_1 = require("./morseMap");
/**
 * Decodes a Morse code string into English text.
 *
 * Supports:
 * - Single letter morse (e.g. "...." -> "H")
 * - Word morse with spaces (e.g. ".... . .-.. .-.. ---" -> "HELLO")
 * - Full sentences with slash or multiple spaces (e.g. ".... . .-.. .-.. --- / .-- --- .-. .-.. -.." -> "HELLO WORLD")
 * - Special control commands [BKSP] and [CLEAR]
 */
function decodeFromMorse(morse) {
    if (!morse || morse.trim().length === 0) {
        return '';
    }
    // Normalize separators: replace slash with double space, multiple spaces with slash
    const words = morse.trim().split(/\s*\/\s*|\s{2,}/);
    let resultWords = [];
    for (const word of words) {
        const letters = word.trim().split(/\s+/);
        let decodedWord = '';
        for (const letterMorse of letters) {
            if (!letterMorse)
                continue;
            const matchedChar = morseMap_1.MORSE_TO_CHAR[letterMorse];
            if (matchedChar === '[BKSP]') {
                // Remove previous character
                if (decodedWord.length > 0) {
                    decodedWord = decodedWord.slice(0, -1);
                }
                else if (resultWords.length > 0) {
                    const lastWord = resultWords[resultWords.length - 1];
                    if (lastWord.length > 1) {
                        resultWords[resultWords.length - 1] = lastWord.slice(0, -1);
                    }
                    else {
                        resultWords.pop();
                    }
                }
            }
            else if (matchedChar === '[CLEAR]') {
                decodedWord = '';
                resultWords = [];
            }
            else if (matchedChar) {
                decodedWord += matchedChar;
            }
            else {
                // Unknown symbol
                decodedWord += '?';
            }
        }
        if (decodedWord.length > 0) {
            resultWords.push(decodedWord);
        }
    }
    return resultWords.join(' ');
}
/**
 * Decodes a single morse letter/symbol
 */
function decodeSingleLetter(letterMorse) {
    const clean = letterMorse.trim();
    return morseMap_1.MORSE_TO_CHAR[clean] || null;
}
