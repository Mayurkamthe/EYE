export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  isOnline?: boolean;
  lastSeen?: number;
  createdAt: number;
}

export type MessageInputMethod = 'blink' | 'manual';
export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  receiverId: string;
  text: string;
  morseCode?: string;
  inputMethod: MessageInputMethod;
  createdAt: number;
  status: MessageStatus;
}

export interface ChatSession {
  id: string;
  participants: string[];
  participantDetails?: { [uid: string]: { displayName: string; email: string } };
  lastMessage?: {
    text: string;
    createdAt: number;
    senderId: string;
  };
  updatedAt: number;
}

export type BlinkType = 'short' | 'long' | 'none' | 'ignored';

export interface BlinkDetectionMetrics {
  isEyeClosed: boolean;
  leftEyeScore: number;
  rightEyeScore: number;
  ear: number; // Eye Aspect Ratio
  blinkDurationMs: number;
  lastBlinkType: BlinkType;
  blinkCount: number;
  faceDetected: boolean;
  isCommunicating: boolean; // Start/Stop communication mode
}

export interface BlinkSettings {
  shortBlinkMin: number; // default 100 ms
  shortBlinkMax: number; // default 350 ms
  longBlinkMin: number;  // default 500 ms
  longBlinkMax: number;  // default 1200 ms
  letterGapTimeout: number; // default 800 ms
  wordGapTimeout: number;   // default 1800 ms
  earThreshold: number;     // default 0.22
  soundFeedback: boolean;
  vibrateFeedback: boolean;
  highContrast: boolean;
  pythonServiceUrl: string; // e.g. ws://10.0.2.2:8765/ws/blink or ws://192.168.x.x:8765/ws/blink
}

export interface CalibrationResult {
  naturalEarOpen: number;
  naturalEarClosed: number;
  recommendedThreshold: number;
}

