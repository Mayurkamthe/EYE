# EyeBlink Morse – Real-Time Hands-Free Communication App

**EyeBlink Morse** is a production-ready Android MVP application built with React Native, Expo (SDK 58), TypeScript, and Expo Router. It enables hands-free communication for users by translating intentional eye blinks into Morse code, decoding them into plain English text, and sending messages to contacts in real time via Firebase.

---

## 1. Features

- **Actual Camera-Based Eye Blink Detection**: Powered by MediaPipe Face Landmarker WebAssembly/GPU computer vision pipeline and `expo-camera`.
- **Short Blink = Dot (`.`)**: Configurable (default: 100–350 ms).
- **Long Blink = Dash (`-`)**: Configurable (default: 500–1200 ms).
- **Involuntary Flutter Filtering**: Discards involuntary twitches (< 100 ms) and ambiguous pauses to prevent accidental triggers.
- **Letter & Word Separators**: Automatic character finalization after 800 ms idle, and space insertion after 1800 ms idle.
- **Start/Stop Communication Mode**: Dedicated safety toggle prevents ordinary casual blinking from generating messages.
- **Calibration Engine**: Automatically calculates the user's natural open vs closed Eye Aspect Ratio (EAR) baseline.
- **Real-Time 1-on-1 Chat**: Cloud Firestore real-time snapshot listeners for instant message synchronization.
- **Online Presence**: Firebase Realtime Database tracks active user connection states.
- **Fallback Keyboard**: Morse keypad + standard text input for seamless testing and accessibility.
- **Modern Dark UI**: Designed for Android with `#0B1020` background, `#151D32` cards, `#6366F1` primary, `#22D3EE` secondary accents.

---

## 2. Architecture & Project Structure

```
EyeBlinkMorse/
├── app/
│   ├── _layout.tsx         # Root navigation stack & auth listener
│   ├── index.tsx           # 1. Splash Screen & auth routing
│   ├── login.tsx           # 2. Login Screen
│   ├── register.tsx        # 2b. User Registration Screen
│   ├── home.tsx            # 3. Home Dashboard & active chats
│   ├── contacts.tsx        # 4. Contacts & user search
│   ├── chat/
│   │   └── [id].tsx        # 5. One-to-one Real-Time Chat
│   ├── eye-detection.tsx   # 6 & 7. Eye Detection, Morse Decoder & Live Preview
│   └── settings.tsx        # 8. Settings & Eye Calibration Screen
│
├── src/
│   ├── firebase/
│   │   ├── config.ts       # Firebase app, auth, db, rtdb initialization
│   │   ├── auth.ts         # User registration, login, logout, profile sync
│   │   ├── firestore.ts    # Contacts, 1-on-1 chats, real-time message stream
│   │   └── presence.ts     # Realtime Database user presence tracking
│   │
│   ├── morse/
│   │   ├── morseMap.ts     # A-Z, 0-9, punctuation, BKSP and CLEAR codes
│   │   ├── encoder.ts      # English text to Morse code encoder
│   │   ├── decoder.ts      # Morse sequence to English text decoder
│   │   └── blinkDetector.ts# Real-time state machine for eye closures & timing
│   │
│   ├── camera/
│   │   ├── CameraPreview.tsx # Expo Camera front camera wrapper with permissions
│   │   └── EyeDetection.tsx  # MediaPipe Vision Landmarker, EAR calculation, HUD
│   │
│   ├── components/
│   │   ├── MessageBubble.tsx # Chat message bubble with input method badge
│   │   ├── ContactCard.tsx   # User profile card with online badge
│   │   └── MorseKeyboard.tsx # Manual keyboard + interactive Morse keypad
│   │
│   ├── store/
│   │   ├── useAuthStore.ts     # Zustand auth state
│   │   ├── useChatStore.ts     # Zustand chat, messages, contacts state
│   │   ├── useBlinkStore.ts    # Zustand real-time blink & Morse state
│   │   └── useSettingsStore.ts # Zustand persisted threshold settings
│   │
│   └── types/
│       └── index.ts        # TypeScript interfaces for users, chats, messages
│
├── tests/
│   └── morse.test.ts       # Jest/Node unit tests for Morse and BlinkDetector
├── firestore.rules         # Secure Firestore rules (chat members only)
├── database.rules.json     # Firebase Realtime Database presence rules
├── eas.json                # EAS Build configuration for Android APK
└── app.json                # Expo config with Camera permissions & Android package
```

---

## 3. Installation & Setup

### Prerequisites
- Node.js 20+ (Node 22 recommended)
- npm or pnpm
- Android device or Android Studio emulator
- (Optional) EAS CLI: `npm install -g eas-cli`

### Step 1: Install Dependencies
```bash
cd EyeBlinkMorse
npm install
```

### Step 2: Configure Firebase Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Update `.env` with your Firebase project credentials from the Firebase Console:
```env
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSy...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789012:android:...
EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
```

### Step 3: Deploy Firebase Security Rules
In your Firebase Console:
1. Go to **Firestore Database** > **Rules** and paste the contents of `firestore.rules`.
2. Go to **Realtime Database** > **Rules** and paste the contents of `database.rules.json`.
3. Go to **Authentication** > **Sign-in method** and enable **Email/Password**.

---

## 4. Running the Tests

To verify the Morse engine and BlinkDetector state machine:
```bash
npm test
```
All unit tests verify:
- Single character Morse mapping & decoding
- Full sentence Morse encoding
- Full sentence Morse decoding
- Backspace (`........`) and Clear (`----`) control sequences
- Intentional short blink duration (100–350 ms) -> Dot (`.`)
- Intentional long blink duration (500–1200 ms) -> Dash (`-`)
- Involuntary flutter (< 100 ms) rejection

To run TypeScript verification:
```bash
npm run type-check
```

---

## 5. Running the Application

### Option A: Local Development (Expo Start)
```bash
npm start
```
- Press `a` to open on an Android emulator or device connected via USB.

### Option B: Expo Development Build (Recommended for Native Camera & MediaPipe)
```bash
npx expo run:android
```
This generates the native Android build with full camera hardware access and GPU delegates.

---

## 6. Generating an Android APK

Use Expo Application Services (EAS) to generate a standalone Android APK:

1. **Install EAS CLI and Login**:
   ```bash
   npm install -g eas-cli
   eas login
   ```

2. **Configure EAS Project**:
   ```bash
   eas project:init
   ```

3. **Build the Standalone APK**:
   ```bash
   eas build --platform android --profile preview
   ```
   When the cloud build finishes, EAS provides a direct download link for the `.apk` file that can be installed on any Android phone.

4. **Local APK Build (Alternative)**:
   ```bash
   npx expo prebuild
   cd android
   ./gradlew assembleRelease
   ```
   The generated APK will be located at `android/app/build/outputs/apk/release/app-release.apk`.

---

## 7. How to Test Eye Communication

1. **Register User A**: Launch the app, register with email `userA@eyeblink.com`.
2. **Register User B**: In a second emulator or device, register with email `userB@eyeblink.com`.
3. **Start Chat**: On User A's phone, tap **Contacts**, select **User B**, and enter the chat.
4. **Enter Eye Mode**: Tap **Eye Mode** in the top right header (or the cyan Eye button in the input bar).
5. **Start Communication**:
   - Align your face with the green reticle on the front camera preview.
   - Tap **Start** to activate communication mode.
   - **Short blink** (100–350 ms) will register a **Dot** (`.`).
   - **Long blink** (500–1200 ms) will register a **Dash** (`-`).
   - Pause for 800 ms with eyes open: the app automatically decodes the letter (e.g. `....` -> `H`).
   - Pause for 1800 ms: the app adds a space between words.
6. **Send Message**:
   - Tap **Send** (or blink the confirm sequence).
   - User B receives the message instantly via Firebase with the "Eye Blink" badge, timestamp, and Morse representation!
