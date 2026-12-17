"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BlinkDetector = void 0;
const decoder_1 = require("./decoder");
class BlinkDetector {
    constructor(settings, callbacks = {}) {
        // State
        this.isEyeClosed = false;
        this.blinkStartTime = 0;
        this.lastBlinkEndTime = 0;
        this.isCommunicating = false;
        // Buffer
        this.currentLetterMorse = '';
        this.fullMorseCode = '';
        this.decodedText = '';
        // Timers
        this.letterTimer = null;
        this.wordTimer = null;
        this.settings = settings;
        this.callbacks = callbacks;
    }
    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
    }
    startCommunication() {
        this.isCommunicating = true;
        this.clearTimers();
    }
    stopCommunication() {
        this.isCommunicating = false;
        this.clearTimers();
        this.isEyeClosed = false;
    }
    getIsCommunicating() {
        return this.isCommunicating;
    }
    reset() {
        this.clearTimers();
        this.isEyeClosed = false;
        this.blinkStartTime = 0;
        this.lastBlinkEndTime = 0;
        this.currentLetterMorse = '';
        this.fullMorseCode = '';
        this.decodedText = '';
        this.notifyTextChange();
    }
    clearText() {
        this.currentLetterMorse = '';
        this.fullMorseCode = '';
        this.decodedText = '';
        this.notifyTextChange();
    }
    backspace() {
        if (this.currentLetterMorse.length > 0) {
            // Remove last morse symbol in current letter
            this.currentLetterMorse = this.currentLetterMorse.slice(0, -1);
        }
        else if (this.decodedText.length > 0) {
            // Remove last decoded character
            this.decodedText = this.decodedText.slice(0, -1);
        }
        this.notifyTextChange();
    }
    /**
     * Called on every camera frame with current eye aspect ratio or blink score
     * @param ear Current eye aspect ratio or blink closure value (e.g. blendshape score or EAR)
     * @param timestamp Milliseconds timestamp
     * @param faceDetected Whether face is currently detected in frame
     */
    processFrame(ear, timestamp = Date.now(), faceDetected = true) {
        if (!faceDetected) {
            if (this.isEyeClosed) {
                // Lost face tracking during closure, cancel current blink to avoid false positives
                this.isEyeClosed = false;
                this.callbacks.onBlinkStatusChange?.(false, 0);
                this.resumeTimers();
            }
            return;
        }
        // Determine eye state based on threshold
        // If using EAR (Eye Aspect Ratio): lower than threshold means closed.
        const isClosedNow = ear < this.settings.earThreshold;
        if (!this.isEyeClosed && isClosedNow) {
            // Transition: OPEN -> CLOSED
            this.isEyeClosed = true;
            this.blinkStartTime = timestamp;
            // Cancel letter/word timers because user is entering another symbol
            this.clearTimers();
            this.callbacks.onBlinkStatusChange?.(true, 0);
        }
        else if (this.isEyeClosed && isClosedNow) {
            // Ongoing closure
            const currentDuration = timestamp - this.blinkStartTime;
            this.callbacks.onBlinkStatusChange?.(true, currentDuration);
        }
        else if (this.isEyeClosed && !isClosedNow) {
            // Transition: CLOSED -> OPEN
            const duration = timestamp - this.blinkStartTime;
            this.isEyeClosed = false;
            this.lastBlinkEndTime = timestamp;
            this.callbacks.onBlinkStatusChange?.(false, duration);
            // Only record Morse if communication mode is active
            if (this.isCommunicating) {
                this.evaluateBlink(duration);
            }
        }
    }
    /**
     * Evaluates the duration of a closed eye event
     */
    evaluateBlink(duration) {
        let type = 'none';
        let symbol = null;
        if (duration >= this.settings.shortBlinkMin && duration <= this.settings.shortBlinkMax) {
            // Intentional Short Blink = Dot (.)
            type = 'short';
            symbol = '.';
            this.currentLetterMorse += '.';
            this.fullMorseCode += '.';
        }
        else if (duration >= this.settings.longBlinkMin && duration <= this.settings.longBlinkMax) {
            // Intentional Long Blink = Dash (-)
            type = 'long';
            symbol = '-';
            this.currentLetterMorse += '-';
            this.fullMorseCode += '-';
        }
        else {
            // Involuntary natural flutter (<100ms) or ambiguous hold (350-500ms or >1200ms)
            type = 'ignored';
        }
        this.callbacks.onBlinkDetected?.(type, duration, symbol);
        if (symbol !== null) {
            this.notifyTextChange();
            this.scheduleLetterCompletion();
        }
        else {
            this.resumeTimers();
        }
    }
    /** An ignored blink cancelled the pending timers on close, so restart them */
    resumeTimers() {
        if (!this.isCommunicating)
            return;
        if (this.currentLetterMorse.length > 0) {
            this.scheduleLetterCompletion();
        }
        else if (this.decodedText.length > 0) {
            this.scheduleWordCompletion();
        }
    }
    /** Put a message back after a failed send */
    restore(text, morse) {
        this.decodedText = text;
        this.fullMorseCode = morse;
        this.notifyTextChange();
    }
    /**
     * Starts timer to finalize the current letter if no new blink happens within letterGapTimeout
     */
    scheduleLetterCompletion() {
        this.clearTimers();
        this.letterTimer = setTimeout(() => {
            this.finalizeLetter();
        }, this.settings.letterGapTimeout);
    }
    /**
     * Finalizes current accumulated Morse symbols into an English letter
     */
    finalizeLetter() {
        if (this.currentLetterMorse.length === 0)
            return;
        const letterCode = this.currentLetterMorse;
        const decodedChar = (0, decoder_1.decodeSingleLetter)(letterCode);
        if (decodedChar === '[BKSP]') {
            if (this.decodedText.length > 0) {
                this.decodedText = this.decodedText.slice(0, -1);
            }
        }
        else if (decodedChar === '[CLEAR]') {
            this.decodedText = '';
            this.fullMorseCode = '';
        }
        else if (decodedChar !== null) {
            this.decodedText += decodedChar;
            this.fullMorseCode += ' ';
        }
        else {
            // Unrecognized sequence
            this.decodedText += '?';
            this.fullMorseCode += ' ';
        }
        this.callbacks.onLetterFinalized?.(letterCode, decodedChar || '?');
        this.currentLetterMorse = '';
        this.notifyTextChange();
        // Schedule Word Completion (insert space if user pauses longer)
        this.scheduleWordCompletion();
    }
    /**
     * Starts timer to add a space if user pauses longer than wordGapTimeout
     */
    scheduleWordCompletion() {
        if (this.wordTimer) {
            clearTimeout(this.wordTimer);
        }
        this.wordTimer = setTimeout(() => {
            if (this.decodedText.length > 0 && !this.decodedText.endsWith(' ')) {
                this.decodedText += ' ';
                this.fullMorseCode += ' / ';
                this.callbacks.onWordFinalized?.();
                this.notifyTextChange();
            }
        }, this.settings.wordGapTimeout - this.settings.letterGapTimeout);
    }
    clearTimers() {
        if (this.letterTimer) {
            clearTimeout(this.letterTimer);
            this.letterTimer = null;
        }
        if (this.wordTimer) {
            clearTimeout(this.wordTimer);
            this.wordTimer = null;
        }
    }
    notifyTextChange() {
        this.callbacks.onDecodedTextChange?.(this.decodedText, this.currentLetterMorse);
    }
    getDecodedText() {
        return this.decodedText;
    }
    getCurrentMorse() {
        return this.currentLetterMorse;
    }
    getFullMorse() {
        return this.fullMorseCode;
    }
}
exports.BlinkDetector = BlinkDetector;
