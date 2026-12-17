const assert = require('node:assert');

// Test Morse Map from compiled JS
const { CHAR_TO_MORSE, MORSE_TO_CHAR } = require('../dist_test/morse/morseMap.js');
const { encodeToMorse } = require('../dist_test/morse/encoder.js');
const { decodeFromMorse, decodeSingleLetter } = require('../dist_test/morse/decoder.js');
const { BlinkDetector } = require('../dist_test/morse/blinkDetector.js');

console.log('======================================================');
console.log('RUNNING MORSE CODE & EYE BLINK DETECTOR UNIT TESTS');
console.log('======================================================');

// Test 1: Character mappings
assert.strictEqual(CHAR_TO_MORSE['H'], '....', 'H should be ....');
assert.strictEqual(CHAR_TO_MORSE['E'], '.', 'E should be .');
assert.strictEqual(CHAR_TO_MORSE['L'], '.-..', 'L should be .-..');
assert.strictEqual(CHAR_TO_MORSE['O'], '---', 'O should be ---');
assert.strictEqual(decodeSingleLetter('....'), 'H', '.... should decode to H');
console.log('✓ Test 1: Single character mappings (H, E, L, O) passed');

// Test 2: Text encoding
const encoded = encodeToMorse('HELLO WORLD');
assert.strictEqual(encoded, '.... . .-.. .-.. --- / .-- --- .-. .-.. -..', 'Encoding HELLO WORLD failed');
console.log('✓ Test 2: Text encoding (HELLO WORLD -> .... . .-.. .-.. --- / .-- --- .-. .-.. -..) passed');

// Test 3: Text decoding
const decoded = decodeFromMorse('.... . .-.. .-.. --- / .-- --- .-. .-.. -..');
assert.strictEqual(decoded, 'HELLO WORLD', 'Decoding HELLO WORLD failed');
console.log('✓ Test 3: Text decoding (Morse -> English) passed');

// Test 4: Backspace and Clear commands
const morseWithBksp = '.... . .-.. .-.. --- ........'; // HELLO + [BKSP]
assert.strictEqual(decodeFromMorse(morseWithBksp), 'HELL', 'Backspace handling failed');

const morseWithClear = '.... . .-.. .-.. --- ----'; // HELLO + [CLEAR]
assert.strictEqual(decodeFromMorse(morseWithClear), '', 'Clear handling failed');
console.log('✓ Test 4: Backspace and Clear Morse control codes passed');

// Test 5: BlinkDetector short blink (Dot)
let detectedType = '';
let detectedSymbol = '';
const defaultSettings = {
  shortBlinkMin: 100,
  shortBlinkMax: 350,
  longBlinkMin: 500,
  longBlinkMax: 1200,
  letterGapTimeout: 800,
  wordGapTimeout: 1800,
  earThreshold: 0.22,
  soundFeedback: true,
  vibrateFeedback: true,
  highContrast: false,
};

const detector = new BlinkDetector(defaultSettings, {
  onBlinkDetected: (type, duration, symbol) => {
    detectedType = type;
    detectedSymbol = symbol;
  },
});

detector.startCommunication();

// 200ms blink -> Dot
detector.processFrame(0.12, 1000, true);
detector.processFrame(0.35, 1200, true);
assert.strictEqual(detectedType, 'short', 'Expected short blink');
assert.strictEqual(detectedSymbol, '.', 'Expected dot symbol');
assert.strictEqual(detector.getCurrentMorse(), '.', 'Buffer should hold dot');
console.log('✓ Test 5: Intentional short blink (200ms) -> Dot (.) passed');

// Test 6: BlinkDetector long blink (Dash)
detector.processFrame(0.12, 2000, true);
detector.processFrame(0.35, 2700, true); // 700ms -> Dash
assert.strictEqual(detectedType, 'long', 'Expected long blink');
assert.strictEqual(detectedSymbol, '-', 'Expected dash symbol');
assert.strictEqual(detector.getCurrentMorse(), '.-', 'Buffer should hold .-');
console.log('✓ Test 6: Intentional long blink (700ms) -> Dash (-) passed');

// Test 7: Involuntary blink (< 100ms)
detector.processFrame(0.12, 4000, true);
detector.processFrame(0.35, 4050, true); // 50ms flutter
assert.strictEqual(detectedType, 'ignored', 'Expected flutter to be ignored');
assert.strictEqual(detector.getCurrentMorse(), '.-', 'Buffer should be unchanged');
console.log('✓ Test 7: Involuntary blink flutter (<100ms) correctly ignored passed');

// Test 8: a flutter must not stop the pending letter from being finalized
detector.clearText();
detector.startCommunication();
detector.processFrame(0.12, 5000, true);
detector.processFrame(0.35, 5200, true); // dot
detector.processFrame(0.12, 5300, true);
detector.processFrame(0.35, 5340, true); // flutter
setTimeout(() => {
  assert.strictEqual(detector.getDecodedText(), 'E', 'Letter should finalize after a flutter');
  console.log('✓ Test 8: Letter finalizes after a flutter passed');
  detector.stopCommunication();
  console.log('======================================================');
  console.log('SUCCESS: ALL 8/8 MORSE & BLINK TESTS PASSED!');
  console.log('======================================================');
}, 1000);
