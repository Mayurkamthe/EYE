import { BlinkSettings, BlinkType } from '../types';
import { decodeSingleLetter } from './decoder';

export interface BlinkDetectorCallbacks {
  onBlinkStatusChange?: (isClosed: boolean, durationMs: number) => void;
  onBlinkDetected?: (type: BlinkType, durationMs: number, symbol: string | null) => void;
  onLetterFinalized?: (letterMorse: string, decodedChar: string) => void;
  onWordFinalized?: () => void;
  onDecodedTextChange?: (fullText: string, currentMorse: string) => void;
}

export class BlinkDetector {
  private settings: BlinkSettings;
  private callbacks: BlinkDetectorCallbacks;

  // State
  private isEyeClosed: boolean = false;
  private blinkStartTime: number = 0;
  private lastBlinkEndTime: number = 0;
  private isCommunicating: boolean = false;

  // Buffer
  private currentLetterMorse: string = '';
  private fullMorseCode: string = '';
  private decodedText: string = '';

  // Timers
  private letterTimer: ReturnType<typeof setTimeout> | null = null;
  private wordTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(settings: BlinkSettings, callbacks: BlinkDetectorCallbacks = {}) {
    this.settings = settings;
    this.callbacks = callbacks;
  }

  public updateSettings(newSettings: Partial<BlinkSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
  }

  public startCommunication(): void {
    this.isCommunicating = true;
    this.clearTimers();
  }

  public stopCommunication(): void {
    this.isCommunicating = false;
    this.clearTimers();
    this.isEyeClosed = false;
  }

  public getIsCommunicating(): boolean {
    return this.isCommunicating;
  }

  public reset(): void {
    this.clearTimers();
    this.isEyeClosed = false;
    this.blinkStartTime = 0;
    this.lastBlinkEndTime = 0;
    this.currentLetterMorse = '';
    this.fullMorseCode = '';
    this.decodedText = '';
    this.notifyTextChange();
  }

  public clearText(): void {
    this.currentLetterMorse = '';
    this.fullMorseCode = '';
    this.decodedText = '';
    this.notifyTextChange();
  }

  public backspace(): void {
    if (this.currentLetterMorse.length > 0) {
      // Remove last morse symbol in current letter
      this.currentLetterMorse = this.currentLetterMorse.slice(0, -1);
    } else if (this.decodedText.length > 0) {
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
  public processFrame(ear: number, timestamp: number = Date.now(), faceDetected: boolean = true): void {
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
    } else if (this.isEyeClosed && isClosedNow) {
      // Ongoing closure
      const currentDuration = timestamp - this.blinkStartTime;
      this.callbacks.onBlinkStatusChange?.(true, currentDuration);
    } else if (this.isEyeClosed && !isClosedNow) {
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
  private evaluateBlink(duration: number): void {
    let type: BlinkType = 'none';
    let symbol: string | null = null;

    if (duration >= this.settings.shortBlinkMin && duration <= this.settings.shortBlinkMax) {
      // Intentional Short Blink = Dot (.)
      type = 'short';
      symbol = '.';
      this.currentLetterMorse += '.';
      this.fullMorseCode += '.';
    } else if (duration >= this.settings.longBlinkMin && duration <= this.settings.longBlinkMax) {
      // Intentional Long Blink = Dash (-)
      type = 'long';
      symbol = '-';
      this.currentLetterMorse += '-';
      this.fullMorseCode += '-';
    } else {
      // Involuntary natural flutter (<100ms) or ambiguous hold (350-500ms or >1200ms)
      type = 'ignored';
    }

    this.callbacks.onBlinkDetected?.(type, duration, symbol);

    if (symbol !== null) {
      this.notifyTextChange();
      this.scheduleLetterCompletion();
    } else {
      this.resumeTimers();
    }
  }

  /** An ignored blink cancelled the pending timers on close, so restart them */
  private resumeTimers(): void {
    if (!this.isCommunicating) return;
    if (this.currentLetterMorse.length > 0) {
      this.scheduleLetterCompletion();
    } else if (this.decodedText.length > 0) {
      this.scheduleWordCompletion();
    }
  }

  /** Put a message back after a failed send */
  public restore(text: string, morse: string): void {
    this.decodedText = text;
    this.fullMorseCode = morse;
    this.notifyTextChange();
  }

  /**
   * Starts timer to finalize the current letter if no new blink happens within letterGapTimeout
   */
  private scheduleLetterCompletion(): void {
    this.clearTimers();

    this.letterTimer = setTimeout(() => {
      this.finalizeLetter();
    }, this.settings.letterGapTimeout);
  }

  /**
   * Finalizes current accumulated Morse symbols into an English letter
   */
  private finalizeLetter(): void {
    if (this.currentLetterMorse.length === 0) return;

    const letterCode = this.currentLetterMorse;
    const decodedChar = decodeSingleLetter(letterCode);

    if (decodedChar === '[BKSP]') {
      if (this.decodedText.length > 0) {
        this.decodedText = this.decodedText.slice(0, -1);
      }
    } else if (decodedChar === '[CLEAR]') {
      this.decodedText = '';
      this.fullMorseCode = '';
    } else if (decodedChar !== null) {
      this.decodedText += decodedChar;
      this.fullMorseCode += ' ';
    } else {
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
  private scheduleWordCompletion(): void {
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

  private clearTimers(): void {
    if (this.letterTimer) {
      clearTimeout(this.letterTimer);
      this.letterTimer = null;
    }
    if (this.wordTimer) {
      clearTimeout(this.wordTimer);
      this.wordTimer = null;
    }
  }

  private notifyTextChange(): void {
    this.callbacks.onDecodedTextChange?.(this.decodedText, this.currentLetterMorse);
  }

  public getDecodedText(): string {
    return this.decodedText;
  }

  public getCurrentMorse(): string {
    return this.currentLetterMorse;
  }

  public getFullMorse(): string {
    return this.fullMorseCode;
  }
}

