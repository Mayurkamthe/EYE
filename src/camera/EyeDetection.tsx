import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Vibration,
  Linking,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useCameraPermissions } from 'expo-camera';
import { CameraPreview } from './CameraPreview';
import { useBlinkStore } from '../store/useBlinkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import {
  Eye,
  EyeOff,
  Play,
  Square,
  Delete,
  Trash2,
  Sliders,
  Send,
  AlertCircle,
  Camera,
  Layers,
  Cpu,
  Wifi,
  WifiOff,
} from 'lucide-react-native';

interface EyeDetectionProps {
  onSendMessage?: (text: string, morseCode: string) => Promise<boolean>;
  recipientName?: string;
  /** When true, automatically start communication mode once the camera is ready */
  autoStart?: boolean;
  /** Start calibration as soon as a face is detected */
  autoCalibrate?: boolean;
}

export const EyeDetection: React.FC<EyeDetectionProps> = ({
  onSendMessage,
  recipientName,
  autoStart = false,
  autoCalibrate = false,
}) => {
  const webViewRef = useRef<WebView>(null);
  const [visionLoaded, setVisionLoaded] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<'native' | 'mediapipe' | 'python_ml'>(
    // react-native-webview has no web build, so web keeps the manual button.
    Platform.OS === 'web' ? 'native' : 'mediapipe'
  );
  const [permission, requestPermission] = useCameraPermissions();
  const [pythonStatus, setPythonStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [pythonModelMethod, setPythonModelMethod] = useState<string>('ML Model');
  const pythonWsRef = useRef<WebSocket | null>(null);
  const cameraRef = useRef<any>(null);
  const captureIntervalRef = useRef<any>(null);
  const isCapturingRef = useRef<boolean>(false);

  const {
    faceDetected,
    isEyeClosed,
    blinkDurationMs,
    ear,
    lastBlinkType,
    totalBlinks,
    isCommunicating,
    currentLetterMorse,
    decodedText,
    fullMorseCode,
    toggleCommunication,
    startCommunication,
    stopCommunication,
    processMetrics,
    clearText,
    restoreText,
    backspace,
    isCalibrating,
    calibrationStep,
    startCalibration,
    cancelCalibration,
    calibrationResult,
    calibrationError,
  } = useBlinkStore();

  const {
    shortBlinkMin,
    shortBlinkMax,
    longBlinkMin,
    longBlinkMax,
    earThreshold,
    vibrateFeedback,
    pythonServiceUrl,
  } = useSettingsStore();

  useEffect(() => {
    if (cameraMode === 'mediapipe' && permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [cameraMode, permission?.granted]);

  const hasAutoCalibratedRef = useRef(false);
  useEffect(() => {
    if (autoCalibrate && faceDetected && !hasAutoCalibratedRef.current) {
      hasAutoCalibratedRef.current = true;
      startCalibration();
    }
  }, [autoCalibrate, faceDetected, startCalibration]);

  // Buzz on each step change: the user cannot read the screen with eyes closed
  useEffect(() => {
    if (Platform.OS !== 'web' && (calibrationStep === 'measuring_closed' || calibrationStep === 'completed')) {
      Vibration.vibrate(300);
    }
  }, [calibrationStep]);

  // Press-and-hold timer for manual blink simulation on native camera view
  const pressStartRef = useRef<number>(0);
  const pressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Haptic feedback when a dot or dash is registered
  useEffect(() => {
    if (vibrateFeedback && (lastBlinkType === 'short' || lastBlinkType === 'long')) {
      if (Platform.OS !== 'web') {
        Vibration.vibrate(lastBlinkType === 'short' ? 40 : 120);
      }
    }
  }, [totalBlinks, lastBlinkType, vibrateFeedback]);

  // Auto-start communication mode when autoStart prop is set and camera is loaded
  const hasAutoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStart && !hasAutoStartedRef.current && !isCommunicating) {
      // Short delay to let the camera preview mount
      const timer = setTimeout(() => {
        startCommunication();
        hasAutoStartedRef.current = true;
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [autoStart, isCommunicating, startCommunication]);

  // WebSocket frame streaming connection for Python ML mode
  useEffect(() => {
    if (cameraMode !== 'python_ml') {
      if (pythonWsRef.current) {
        pythonWsRef.current.close();
        pythonWsRef.current = null;
      }
      if (captureIntervalRef.current) {
        clearInterval(captureIntervalRef.current);
        captureIntervalRef.current = null;
      }
      setPythonStatus('disconnected');
      return;
    }

    setPythonStatus('connecting');
    const targetUrl = pythonServiceUrl || 'ws://10.0.2.2:8765/ws/blink';
    let ws: WebSocket;
    try {
      ws = new WebSocket(targetUrl);
    } catch (e) {
      console.warn('[Python ML] WebSocket init error:', e);
      setPythonStatus('error');
      return;
    }

    ws.onopen = () => {
      setPythonStatus('connected');
      ws.send(
        JSON.stringify({
          type: 'CONFIG',
          earThreshold,
          shortBlinkMin,
          shortBlinkMax,
          longBlinkMin,
          longBlinkMax,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'METRICS') {
          processMetrics(data.ear, data.faceDetected);
          if (data.classification?.method) {
            setPythonModelMethod(data.classification.method);
          }
        }
      } catch (err) {
        // ignore parse error
      }
    };

    ws.onerror = (e) => {
      console.warn('[Python ML] WebSocket error:', e);
      setPythonStatus('error');
    };

    ws.onclose = () => {
      setPythonStatus('disconnected');
    };

    pythonWsRef.current = ws;

    // Start background frame grabber
    captureIntervalRef.current = setInterval(async () => {
      if (
        ws.readyState === WebSocket.OPEN &&
        cameraRef.current &&
        !isCapturingRef.current
      ) {
        isCapturingRef.current = true;
        try {
          const photo = await cameraRef.current.takePictureAsync({
            base64: true,
            quality: 0.25,
            shutterSound: false,
            skipProcessing: true,
          });
          if (photo?.base64 && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'FRAME',
                frame: photo.base64,
                timestampMs: Date.now(),
              })
            );
          }
        } catch {
          // ignore transient frame capture errors
        } finally {
          isCapturingRef.current = false;
        }
      }
    }, 200);

    return () => {
      if (captureIntervalRef.current) {
        clearInterval(captureIntervalRef.current);
        captureIntervalRef.current = null;
      }
      if (ws) {
        ws.close();
      }
    };
  }, [
    cameraMode,
    pythonServiceUrl,
    earThreshold,
    shortBlinkMin,
    shortBlinkMax,
    longBlinkMin,
    longBlinkMax,
    processMetrics,
  ]);

  // Handle messages received from the MediaPipe Face Landmarker runner
  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'READY') {
        setVisionLoaded(true);
        setPipelineError(null);
      } else if (data.type === 'METRICS') {
        processMetrics(data.ear, data.faceDetected);
      } else if (data.type === 'FALLBACK_TO_NATIVE' || data.type === 'ERROR') {
        const reason = data.reason || data.message || 'Unknown error';
        console.warn('MediaPipe unavailable:', reason);
        setPipelineError(reason);
        setCameraMode('native');
      }
    } catch (err) {
      console.warn('Invalid message from MediaPipe runner:', err);
    }
  };

  // Manual blink interaction handlers for native camera mode
  const handleNativeBlinkPressIn = () => {
    pressStartRef.current = Date.now();
    processMetrics(0.12, true); // Eye closed

    if (pressIntervalRef.current) clearInterval(pressIntervalRef.current);
    pressIntervalRef.current = setInterval(() => {
      const duration = Date.now() - pressStartRef.current;
      useBlinkStore.setState({ blinkDurationMs: duration, isEyeClosed: true });
    }, 50);
  };

  const handleNativeBlinkPressOut = () => {
    if (pressIntervalRef.current) {
      clearInterval(pressIntervalRef.current);
      pressIntervalRef.current = null;
    }
    processMetrics(0.35, true); // Eye open
  };

  /**
   * Embedded MediaPipe Face Landmarker runner with secure context and getUserMedia polyfill
   */
  const mediaPipeHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body, html { width: 100%; height: 100%; overflow: hidden; background: #FFFFFF; }
    #videoContainer { position: relative; width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; }
    video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
    #statusOverlay { position: absolute; top: 12px; left: 12px; color: #008069; font-family: monospace; font-size: 11px; z-index: 10; background: rgba(0, 0, 0, 0.7); padding: 4px 8px; border-radius: 6px; }
  </style>
  <script type="module">
    function post(type, payload = {}) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type, ...payload }));
      }
    }

    // Polyfill getUserMedia for Android WebView
    function getMediaStream(constraints) {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        return navigator.mediaDevices.getUserMedia(constraints);
      }
      const legacyGetUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
      if (legacyGetUserMedia) {
        return new Promise((resolve, reject) => {
          legacyGetUserMedia.call(navigator, constraints, resolve, reject);
        });
      }
      return Promise.reject(new Error("getUserMedia not supported in this WebView context"));
    }

    async function initializeVision() {
      const statusEl = document.getElementById('statusOverlay');
      try {
        statusEl.innerText = 'Initializing vision engine...';

        // Check if media access is supported
        let stream = null;
        try {
          stream = await getMediaStream({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          });
        } catch (mediaErr) {
          console.warn("Camera stream restricted in WebView, falling back to Native Camera View", mediaErr);
          post('FALLBACK_TO_NATIVE', { reason: mediaErr.message });
          return;
        }

        const { FaceLandmarker, FilesetResolver } = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');

        const filesetResolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );

        const createLandmarker = (delegate) => FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate,
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        // Some Android WebViews have no usable GPU delegate.
        const faceLandmarker = await createLandmarker('GPU').catch(() => createLandmarker('CPU'));

        const video = document.getElementById('webcam');
        video.addEventListener('loadeddata', () => {
          statusEl.innerText = 'MediaPipe Active';
          post('READY');
          
          let lastVideoTime = -1;
          function loop() {
            if (video.currentTime !== lastVideoTime && video.readyState >= 2) {
              lastVideoTime = video.currentTime;
              const results = faceLandmarker.detectForVideo(video, performance.now());
              if (results.faceLandmarks && results.faceLandmarks.length > 0) {
                let ear = 0.30;
                if (results.faceBlendshapes && results.faceBlendshapes.length > 0) {
                  const shapes = results.faceBlendshapes[0].categories;
                  const blinkL = shapes.find(s => s.categoryName === 'eyeBlinkLeft')?.score || 0;
                  const blinkR = shapes.find(s => s.categoryName === 'eyeBlinkRight')?.score || 0;
                  const avgBlink = (blinkL + blinkR) / 2;
                  ear = 0.35 - (avgBlink * 0.25);
                }
                post('METRICS', { ear: parseFloat(ear.toFixed(4)), faceDetected: true });
              } else {
                post('METRICS', { ear: 0.32, faceDetected: false });
              }
            }
            requestAnimationFrame(loop);
          }
          loop();
        });
        video.srcObject = stream;
        video.play();
      } catch (err) {
        console.warn('Vision init caught error:', err);
        post('FALLBACK_TO_NATIVE', { message: err.message });
      }
    }

    window.onload = initializeVision;
  </script>
</head>
<body>
  <div id="videoContainer">
    <div id="statusOverlay">Loading Vision Module...</div>
    <video id="webcam" autoplay playsinline muted></video>
  </div>
</body>
</html>
  `;

  // Determine current blink duration classification
  const getBlinkClassification = () => {
    if (!isEyeClosed) return null;
    if (blinkDurationMs < shortBlinkMin) {
      return { label: 'Natural Flutter...', color: '#667781' };
    }
    if (blinkDurationMs <= shortBlinkMax) {
      return { label: 'DOT (•) Target', color: '#008069' };
    }
    if (blinkDurationMs < longBlinkMin) {
      return { label: 'Ambiguous Gap', color: '#008069' };
    }
    if (blinkDurationMs <= longBlinkMax) {
      return { label: 'DASH (—) Target', color: '#008069' };
    }
    return { label: 'Hold / Reset', color: '#EF4444' };
  };

  const blinkClass = getBlinkClassification();

  return (
    <View style={styles.container}>
      {/* Front Camera View Box */}
      <View style={styles.cameraBox}>
        {cameraMode === 'mediapipe' && !permission?.granted ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionText}>Camera access is needed to detect blinks.</Text>
            <TouchableOpacity
              onPress={() => (permission?.canAskAgain === false ? Linking.openSettings() : requestPermission())}
            >
              <Text style={styles.permissionLink}>Allow camera</Text>
            </TouchableOpacity>
          </View>
        ) : cameraMode !== 'mediapipe' ? (
          <CameraPreview facing="front" cameraRef={cameraRef}>
            {/* Native reticle and overlay rendered inside native CameraPreview */}
            <View style={styles.nativeCameraOverlay}>
              <View style={styles.reticleContainer}>
                <View
                  style={[
                    styles.reticleFrame,
                    isEyeClosed && styles.reticleClosed,
                    !isEyeClosed && styles.reticleOpen,
                  ]}
                />
                {blinkClass && (
                  <View style={[styles.durationIndicator, { borderColor: blinkClass.color }]}>
                    <Text style={[styles.durationIndicatorText, { color: blinkClass.color }]}>
                      {blinkClass.label} ({blinkDurationMs}ms)
                    </Text>
                  </View>
                )}
                {cameraMode === 'python_ml' && (
                  <View style={styles.pythonStatusPill}>
                    {pythonStatus === 'connected' ? (
                      <Wifi size={12} color="#22C55E" />
                    ) : pythonStatus === 'connecting' ? (
                      <ActivityIndicator size="small" color="#008069" />
                    ) : (
                      <WifiOff size={12} color="#EF4444" />
                    )}
                    <Text style={styles.pythonStatusPillText}>
                      {pythonStatus === 'connected'
                        ? `Python ML Active (${pythonModelMethod})`
                        : pythonStatus === 'connecting'
                        ? 'Connecting ML Service...'
                        : 'ML Offline (Tap Trigger Below)'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Interactive Eyelid Blink Trigger Button on screen */}
              <View style={styles.blinkTriggerBar}>
                <Pressable
                  style={({ pressed }) => [
                    styles.blinkTriggerBtn,
                    pressed && styles.blinkTriggerBtnPressed,
                  ]}
                  onPressIn={handleNativeBlinkPressIn}
                  onPressOut={handleNativeBlinkPressOut}
                >
                  <Eye size={20} color="#FFFFFF" />
                  <Text style={styles.blinkTriggerText}>
                    {isEyeClosed
                      ? `BLINKING (${blinkDurationMs}ms)...`
                      : 'HOLD TO BLINK (Tap = Dot, Hold = Dash)'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </CameraPreview>
        ) : (
          <WebView
            ref={webViewRef as any}
            originWhitelist={['*']}
            source={{ html: mediaPipeHtml, baseUrl: 'https://localhost' }}
            style={styles.webView}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            mediaCapturePermissionGrantType="grant"
            onPermissionRequest={(req: any) => req.grant(req.resources)}
            onMessage={handleWebViewMessage}
          />
        )}

        {/* HUD Top Bar: Status Badges and Camera Mode Switcher */}
        <View style={styles.hudTopBar}>
          <View
            style={[
              styles.hudBadge,
              {
                backgroundColor:
                  cameraMode === 'python_ml'
                    ? pythonStatus === 'connected'
                      ? '#D8F5E3'
                      : '#FFF4CE'
                    : faceDetected || cameraMode === 'native'
                    ? '#D8F5E3'
                    : '#FDE7E7',
              },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    cameraMode === 'python_ml'
                      ? pythonStatus === 'connected'
                        ? '#22C55E'
                        : '#008069'
                      : faceDetected || cameraMode === 'native'
                      ? '#22C55E'
                      : '#EF4444',
                },
              ]}
            />
            <Text style={styles.hudBadgeText}>
              {cameraMode === 'python_ml'
                ? pythonStatus === 'connected'
                  ? `Python ML (EAR: ${ear.toFixed(2)})`
                  : 'Python ML Connecting...'
                : cameraMode === 'native'
                ? 'Front Camera Active'
                : faceDetected
                ? 'Face Locked'
                : 'Searching Face...'}
            </Text>
          </View>

          <View style={styles.hudRightGroup}>
            <View
              style={[
                styles.hudBadge,
                {
                  backgroundColor: isEyeClosed
                    ? '#FFF4CE'
                    : '#E9EDEF',
                },
              ]}
            >
              {isEyeClosed ? (
                <EyeOff size={14} color="#008069" />
              ) : (
                <Eye size={14} color="#008069" />
              )}
              <Text style={styles.hudBadgeText}>
                {isEyeClosed ? `CLOSED (${blinkDurationMs}ms)` : `OPEN`}
              </Text>
            </View>

            {/* Camera Mode Toggle Button */}
            <TouchableOpacity
              style={styles.modeTogglePill}
              onPress={() => {
                if (cameraMode === 'native') setCameraMode('python_ml');
                else if (cameraMode === 'python_ml') setCameraMode('mediapipe');
                else setCameraMode('native');
              }}
            >
              <Cpu size={13} color="#008069" />
              <Text style={styles.modeToggleText}>
                {cameraMode === 'native'
                  ? 'Native'
                  : cameraMode === 'python_ml'
                  ? 'Python ML'
                  : 'MediaPipe'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {pipelineError && cameraMode === 'native' && (
          <Text style={styles.pipelineErrorText}>
            Blink detection could not start ({pipelineError}). Use the hold button.
          </Text>
        )}

        {!isCalibrating && (calibrationError || calibrationStep === 'completed') && (
          <View style={styles.calibrationBanner}>
            <Text style={styles.calibrationTitle}>
              {calibrationError ?? `Calibrated. Threshold ${calibrationResult?.recommendedThreshold}`}
            </Text>
          </View>
        )}

        {/* Calibration Banner if Active */}
        {isCalibrating && (
          <View style={styles.calibrationBanner}>
            <Text style={styles.calibrationTitle}>
              {calibrationStep === 'measuring_open'
                ? 'Step 1/2: Look straight with eyes naturally open'
                : 'Step 2/2: Close your eyes until the phone buzzes'}
            </Text>
            <TouchableOpacity style={styles.cancelCalBtn} onPress={cancelCalibration}>
              <Text style={styles.cancelCalBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Morse Code Decoder & Live Message Preview Box */}
      <View style={styles.decoderCard}>
        {/* Header with Mode Toggle & Recipient info */}
        <View style={styles.decoderHeader}>
          <View>
            <Text style={styles.sectionSubtitle}>
              {recipientName ? `Sending to ${recipientName}` : 'No recipient'}
            </Text>
            <Text style={styles.sectionTitle}>Message</Text>
          </View>

          <TouchableOpacity
            style={[
              styles.modeButton,
              { backgroundColor: isCommunicating ? '#C9463D' : '#2F7D4A' },
            ]}
            onPress={toggleCommunication}
          >
            {isCommunicating ? <Square size={16} color="#FFFFFF" /> : <Play size={16} color="#FFFFFF" />}
            <Text style={styles.modeButtonText}>
              {isCommunicating ? 'Stop' : 'Start'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Current Active Morse Symbol Accumulator */}
        <View style={styles.morseBufferRow}>
          <Text style={styles.bufferLabel}>Current letter</Text>
          <View style={styles.symbolPillsContainer}>
            {currentLetterMorse.length > 0 ? (
              currentLetterMorse.split('').map((sym, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.morsePill,
                    sym === '-' ? styles.dashPill : styles.dotPill,
                  ]}
                >
                  <Text style={styles.morsePillText}>{sym}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.waitingMorseText}>
                {isCommunicating
                  ? 'Blink Short (•) or Long (—) to enter Morse'
                  : 'Press Start to begin communication'}
              </Text>
            )}
          </View>
        </View>

        {/* Decoded English Text Preview */}
        <View style={styles.previewBox}>
          <Text style={styles.previewLabel}>Your message</Text>
          <Text
            style={[
              styles.decodedText,
              decodedText.length === 0 && styles.placeholderText,
            ]}
            numberOfLines={3}
          >
            {decodedText.length > 0 ? decodedText : 'Waiting for eye Morse input...'}
          </Text>
        </View>

        {/* Controls: Backspace, Clear, Calibration, Send Message */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.iconActionButton}
            onPress={backspace}
            accessibilityLabel="Backspace"
          >
            <Delete size={20} color="#667781" />
            <Text style={styles.actionBtnLabel}>Backspace</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconActionButton}
            onPress={clearText}
            accessibilityLabel="Clear Text"
          >
            <Trash2 size={20} color="#EF4444" />
            <Text style={[styles.actionBtnLabel, { color: '#EF4444' }]}>Clear</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconActionButton}
            onPress={startCalibration}
            accessibilityLabel="Calibrate"
          >
            <Sliders size={20} color="#008069" />
            <Text style={[styles.actionBtnLabel, { color: '#008069' }]}>Calibrate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sendButton,
              decodedText.trim().length === 0 && styles.sendButtonDisabled,
            ]}
            disabled={decodedText.trim().length === 0}
            onPress={async () => {
              if (decodedText.trim().length > 0 && onSendMessage) {
                const text = decodedText;
                const morse = fullMorseCode;
                clearText();
                if (!(await onSendMessage(text.trim(), morse))) restoreText(text, morse);
              }
            }}
          >
            <Send size={18} color="#FFFFFF" />
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  permissionBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  permissionText: {
    color: '#111B21',
    textAlign: 'center',
  },
  permissionLink: {
    color: '#008069',
    fontWeight: '700',
  },
  pipelineErrorText: {
    position: 'absolute',
    top: 52,
    left: 12,
    right: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FDE7E7',
    color: '#111B21',
    fontSize: 12,
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  cameraBox: {
    flex: 1.15,
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  nativeCameraOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
  },
  webView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  hudTopBar: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 20,
  },
  hudRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  hudBadgeText: {
    color: '#111B21',
    fontSize: 12,
    fontWeight: '600',
  },
  modeTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  modeToggleText: {
    color: '#008069',
    fontSize: 11,
    fontWeight: '700',
  },
  reticleContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticleFrame: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: '#E9EDEF',
    borderStyle: 'dashed',
  },
  reticleOpen: {
    borderColor: '#22C55E',
  },
  reticleClosed: {
    borderColor: '#008069',
    borderWidth: 3,
    borderStyle: 'solid',
  },
  durationIndicator: {
    marginTop: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  durationIndicatorText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pythonStatusPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  pythonStatusPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  blinkTriggerBar: {
    width: '100%',
    paddingHorizontal: 20,
  },
  blinkTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    borderWidth: 1.5,
    borderColor: '#008069',
    paddingVertical: 12,
    borderRadius: 8,
  },
  blinkTriggerBtnPressed: {
    backgroundColor: '#FFF4CE',
    borderColor: '#008069',
  },
  blinkTriggerText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  calibrationBanner: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    backgroundColor: '#008069',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 30,
  },
  calibrationTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  cancelCalBtn: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  cancelCalBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  decoderCard: {
    flex: 1,
    backgroundColor: '#F0F2F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    justifyContent: 'space-between',
  },
  decoderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionSubtitle: {
    color: '#008069',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionTitle: {
    color: '#111B21',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  modeButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  morseBufferRow: {
    marginVertical: 8,
  },
  bufferLabel: {
    color: '#667781',
    fontSize: 12,
    marginBottom: 6,
    fontWeight: '500',
  },
  symbolPillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 32,
  },
  morsePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotPill: {
    backgroundColor: '#008069',
  },
  dashPill: {
    backgroundColor: '#008069',
  },
  morsePillText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
  },
  waitingMorseText: {
    color: '#667781',
    fontSize: 13,
    fontStyle: 'italic',
  },
  previewBox: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  previewLabel: {
    color: '#667781',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  decodedText: {
    color: '#111B21',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
    minHeight: 28,
  },
  placeholderText: {
    color: '#8696A0',
    fontWeight: '400',
    fontStyle: 'italic',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  iconActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  actionBtnLabel: {
    color: '#667781',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#008069',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 8,
    gap: 6,
    flex: 1.2,
  },
  sendButtonDisabled: {
    backgroundColor: '#D1D7DB',
    opacity: 0.6,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
