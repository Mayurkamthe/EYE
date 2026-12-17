import { create } from 'zustand';
import { BlinkDetector } from '../morse/blinkDetector';
import { useSettingsStore, DEFAULT_SETTINGS } from './useSettingsStore';
import { BlinkType, CalibrationResult } from '../types';

interface BlinkStoreState {
  // Real-time camera & eye detection status
  faceDetected: boolean;
  isEyeClosed: boolean;
  blinkDurationMs: number;
  ear: number;
  lastBlinkType: BlinkType;
  totalBlinks: number;

  // Morse & text buffer
  isCommunicating: boolean;
  currentLetterMorse: string;
  fullMorseCode: string;
  decodedText: string;

  // Calibration state
  isCalibrating: boolean;
  calibrationStep: 'idle' | 'measuring_open' | 'measuring_closed' | 'completed';
  openEarSamples: number[];
  closedEarSamples: number[];
  calibrationResult: CalibrationResult | null;
  calibrationError: string | null;

  // Engine instance
  detector: BlinkDetector | null;

  // Actions
  initializeDetector: () => void;
  toggleCommunication: () => boolean;
  startCommunication: () => void;
  stopCommunication: () => void;
  processMetrics: (ear: number, faceDetected: boolean) => void;
  clearText: () => void;
  restoreText: (text: string, morse: string) => void;
  backspace: () => void;
  appendMorseManual: (symbol: '.' | '-') => void;

  // Calibration Actions
  startCalibration: () => void;
  recordOpenSample: (sample: number) => void;
  recordClosedSample: (sample: number) => void;
  finishCalibration: () => void;
  cancelCalibration: () => void;
}

const MIN_SAMPLES = 8; // the Python mode only delivers a few frames a second
const MIN_EYE_DIFFERENCE = 0.05;
let collectFrom = 0;
let calibrationTimers: ReturnType<typeof setTimeout>[] = [];
const clearCalibrationTimers = () => {
  calibrationTimers.forEach(clearTimeout);
  calibrationTimers = [];
};

export const useBlinkStore = create<BlinkStoreState>((set, get) => ({
  faceDetected: false,
  isEyeClosed: false,
  blinkDurationMs: 0,
  ear: 0.3,
  lastBlinkType: 'none',
  totalBlinks: 0,

  isCommunicating: false,
  currentLetterMorse: '',
  fullMorseCode: '',
  decodedText: '',

  isCalibrating: false,
  calibrationStep: 'idle',
  openEarSamples: [],
  closedEarSamples: [],
  calibrationResult: null,
  calibrationError: null,

  detector: null,

  initializeDetector: () => {
    const settings = useSettingsStore.getState();

    const detector = new BlinkDetector(settings, {
      onBlinkStatusChange: (isClosed, durationMs) => {
        set({ isEyeClosed: isClosed, blinkDurationMs: durationMs });
      },
      onBlinkDetected: (type, durationMs, symbol) => {
        const state = get();
        set({
          lastBlinkType: type,
          totalBlinks: state.totalBlinks + 1,
        });
      },
      onDecodedTextChange: (fullText, currentMorse) => {
        set({
          decodedText: fullText,
          currentLetterMorse: currentMorse,
          fullMorseCode: detector.getFullMorse(),
        });
      },
    });

    set({ detector });
  },

  toggleCommunication: () => {
    const { isCommunicating, startCommunication, stopCommunication } = get();
    if (isCommunicating) {
      stopCommunication();
      return false;
    } else {
      startCommunication();
      return true;
    }
  },

  startCommunication: () => {
    let detector = get().detector;
    if (!detector) {
      get().initializeDetector();
      detector = get().detector;
    }
    detector?.startCommunication();
    set({ isCommunicating: true });
  },

  stopCommunication: () => {
    const detector = get().detector;
    detector?.stopCommunication();
    set({ isCommunicating: false, isEyeClosed: false, blinkDurationMs: 0 });
  },

  processMetrics: (ear, faceDetected) => {
    const { detector, isCalibrating, calibrationStep } = get();

    set({ ear, faceDetected });

    if (isCalibrating) {
      if (!faceDetected) return;
      if (calibrationStep === 'measuring_open') {
        get().recordOpenSample(ear);
      } else if (calibrationStep === 'measuring_closed') {
        get().recordClosedSample(ear);
      }
      return;
    }

    if (detector) {
      detector.processFrame(ear, Date.now(), faceDetected);
    }
  },

  clearText: () => {
    const detector = get().detector;
    detector?.clearText();
    set({ decodedText: '', currentLetterMorse: '', fullMorseCode: '' });
  },

  restoreText: (text, morse) => {
    // Do not overwrite anything blinked while the send was in flight
    if (!get().decodedText) get().detector?.restore(text, morse);
  },

  backspace: () => {
    const detector = get().detector;
    detector?.backspace();
    if (detector) {
      set({
        decodedText: detector.getDecodedText(),
        currentLetterMorse: detector.getCurrentMorse(),
        fullMorseCode: detector.getFullMorse(),
      });
    }
  },

  appendMorseManual: (symbol: '.' | '-') => {
    const detector = get().detector;
    if (detector) {
      // Simulate intentional blink directly into detector
      const duration = symbol === '.' ? 200 : 700;
      detector.processFrame(0.1, Date.now() - duration, true);
      detector.processFrame(0.35, Date.now(), true);
    }
  },

  // Calibration routines. Each step is timed, with a short pause first so the
  // user can react; samples are only kept while a face is detected.
  startCalibration: () => {
    clearCalibrationTimers();
    collectFrom = Date.now() + 1000;
    set({
      isCalibrating: true,
      calibrationStep: 'measuring_open',
      openEarSamples: [],
      closedEarSamples: [],
      calibrationResult: null,
      calibrationError: null,
    });
    calibrationTimers = [
      setTimeout(() => {
        collectFrom = Date.now() + 1500;
        set({ calibrationStep: 'measuring_closed' });
      }, 4000),
      setTimeout(() => get().finishCalibration(), 8500),
    ];
  },

  recordOpenSample: (sample) => {
    if (Date.now() >= collectFrom) set({ openEarSamples: [...get().openEarSamples, sample] });
  },

  recordClosedSample: (sample) => {
    if (Date.now() >= collectFrom) set({ closedEarSamples: [...get().closedEarSamples, sample] });
  },

  finishCalibration: () => {
    clearCalibrationTimers();
    const { openEarSamples, closedEarSamples, detector } = get();
    const fail = (calibrationError: string) =>
      set({ isCalibrating: false, calibrationStep: 'idle', calibrationError });

    if (openEarSamples.length < MIN_SAMPLES || closedEarSamples.length < MIN_SAMPLES) {
      fail('Your face was not visible long enough. Nothing was changed.');
      return;
    }

    // Median, so a stray blink during a step does not skew the result
    const median = (v: number[]) => [...v].sort((x, y) => x - y)[Math.floor(v.length / 2)];
    const open = median(openEarSamples);
    const closed = median(closedEarSamples);

    if (open - closed < MIN_EYE_DIFFERENCE) {
      fail('Open and closed eyes looked too similar. Nothing was changed.');
      return;
    }

    const result: CalibrationResult = {
      naturalEarOpen: parseFloat(open.toFixed(3)),
      naturalEarClosed: parseFloat(closed.toFixed(3)),
      recommendedThreshold: parseFloat(((open + closed) / 2).toFixed(3)),
    };

    useSettingsStore.getState().updateSetting('earThreshold', result.recommendedThreshold);
    detector?.updateSettings({ earThreshold: result.recommendedThreshold });

    set({ isCalibrating: false, calibrationStep: 'completed', calibrationResult: result });
  },

  cancelCalibration: () => {
    clearCalibrationTimers();
    set({
      isCalibrating: false,
      calibrationStep: 'idle',
      openEarSamples: [],
      closedEarSamples: [],
    });
  },
}));

