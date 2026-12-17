import React, { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  Alert,
} from 'react-native';
import { useSettingsStore, DEFAULT_SETTINGS } from '../src/store/useSettingsStore';
import { useBlinkStore } from '../src/store/useBlinkStore';
import { Sliders, RotateCcw, Volume2, Vibrate, Eye, HelpCircle, Cpu, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react-native';

export default function SettingsScreen() {
  const settings = useSettingsStore();
  const router = useRouter();
  const { calibrationResult } = useBlinkStore();

  const [shortMin, setShortMin] = useState(settings.shortBlinkMin.toString());
  const [shortMax, setShortMax] = useState(settings.shortBlinkMax.toString());
  const [longMin, setLongMin] = useState(settings.longBlinkMin.toString());
  const [longMax, setLongMax] = useState(settings.longBlinkMax.toString());
  const [letterGap, setLetterGap] = useState(settings.letterGapTimeout.toString());
  const [wordGap, setWordGap] = useState(settings.wordGapTimeout.toString());
  const [earThresh, setEarThresh] = useState(settings.earThreshold.toString());
  const [pyUrl, setPyUrl] = useState(settings.pythonServiceUrl || 'ws://10.0.2.2:8765/ws/blink');
  const [isTestingPy, setIsTestingPy] = useState(false);

  // Calibration changes the threshold while this screen stays mounted
  useEffect(() => {
    setEarThresh(settings.earThreshold.toString());
  }, [settings.earThreshold]);

  const handleTestPythonService = () => {
    setIsTestingPy(true);
    let resolved = false;

    try {
      const ws = new WebSocket(pyUrl.trim());
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          ws.close();
          setIsTestingPy(false);
          Alert.alert(
            'Connection Timeout',
            `Could not reach Python ML service at ${pyUrl.trim()} within 4 seconds.\n\nMake sure the service is running with 'start.bat' and accessible over the network.`
          );
        }
      }, 4000);

      ws.onopen = () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          ws.send(JSON.stringify({ type: 'PING' }));
        }
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.type === 'PONG') {
            ws.close();
            setIsTestingPy(false);
            Alert.alert(
              'Success!',
              `Python ML Service is online and connected!\n\nEndpoint: ${pyUrl.trim()}`
            );
          }
        } catch {
          ws.close();
          setIsTestingPy(false);
        }
      };

      ws.onerror = (err) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          ws.close();
          setIsTestingPy(false);
          Alert.alert(
            'Connection Failed',
            `Failed to connect to ${pyUrl.trim()}.\n\nTip for Emulators: use ws://10.0.2.2:8765/ws/blink\nTip for Physical Device: use your PC's Wi-Fi IP (e.g. ws://192.168.x.x:8765/ws/blink)`
          );
        }
      };
    } catch (e: any) {
      setIsTestingPy(false);
      Alert.alert('Invalid URL', e.message || 'Please verify the WebSocket URL format.');
    }
  };

  const handleSaveThresholds = () => {
    const sMin = parseInt(shortMin, 10);
    const sMax = parseInt(shortMax, 10);
    const lMin = parseInt(longMin, 10);
    const lMax = parseInt(longMax, 10);
    const lGap = parseInt(letterGap, 10);
    const wGap = parseInt(wordGap, 10);
    const eThresh = parseFloat(earThresh);

    if (isNaN(sMin) || isNaN(sMax) || isNaN(lMin) || isNaN(lMax) || isNaN(lGap) || isNaN(wGap) || isNaN(eThresh)) {
      Alert.alert('Invalid Input', 'Please enter valid numbers for all threshold fields.');
      return;
    }

    if (!(sMin > 0 && sMin < sMax && sMax < lMin && lMin < lMax && lGap > 0 && wGap > lGap && eThresh > 0 && eThresh < 1)) {
      Alert.alert(
        'Invalid Input',
        'Short min < short max < long min < long max, word gap above letter gap, and threshold between 0 and 1.'
      );
      return;
    }

    settings.updateSetting('shortBlinkMin', sMin);
    settings.updateSetting('shortBlinkMax', sMax);
    settings.updateSetting('longBlinkMin', lMin);
    settings.updateSetting('longBlinkMax', lMax);
    settings.updateSetting('letterGapTimeout', lGap);
    settings.updateSetting('wordGapTimeout', wGap);
    settings.updateSetting('earThreshold', eThresh);
    settings.updateSetting('pythonServiceUrl', pyUrl.trim());

    Alert.alert('Saved', 'Blink detection thresholds and ML service settings successfully updated.');
  };

  const handleResetDefaults = async () => {
    await settings.resetSettings();
    setShortMin(DEFAULT_SETTINGS.shortBlinkMin.toString());
    setShortMax(DEFAULT_SETTINGS.shortBlinkMax.toString());
    setLongMin(DEFAULT_SETTINGS.longBlinkMin.toString());
    setLongMax(DEFAULT_SETTINGS.longBlinkMax.toString());
    setLetterGap(DEFAULT_SETTINGS.letterGapTimeout.toString());
    setWordGap(DEFAULT_SETTINGS.wordGapTimeout.toString());
    setEarThresh(DEFAULT_SETTINGS.earThreshold.toString());
    setPyUrl(DEFAULT_SETTINGS.pythonServiceUrl);
    Alert.alert('Reset', 'Thresholds reset to factory defaults.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Calibration Banner Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Eye size={20} color="#008069" />
          <Text style={styles.cardTitle}>Automatic Eye Calibration</Text>
        </View>
        <Text style={styles.cardDesc}>
          Calibrate your normal eye resting state and intentional blink to set the detection threshold.
        </Text>
        {calibrationResult && (
          <View style={styles.calResultBox}>
            <Text style={styles.calResultText}>
              Last Calibration: Open {calibrationResult.naturalEarOpen} / Closed{' '}
              {calibrationResult.naturalEarClosed} → Threshold{' '}
              {calibrationResult.recommendedThreshold}
            </Text>
          </View>
        )}
        <TouchableOpacity style={styles.calibrateButton} onPress={() => router.push({ pathname: '/eye-detection', params: { calibrate: '1' } })}>
          <Sliders size={18} color="#FFFFFF" />
          <Text style={styles.calibrateButtonText}>Run Eye Calibration</Text>
        </TouchableOpacity>
      </View>

      {/* Configurable Thresholds Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Sliders size={20} color="#008069" />
          <Text style={styles.cardTitle}>Blink Timing Thresholds (ms)</Text>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Short Blink Min (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={shortMin}
              onChangeText={setShortMin}
            />
          </View>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Short Blink Max (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={shortMax}
              onChangeText={setShortMax}
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Long Blink Min (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={longMin}
              onChangeText={setLongMin}
            />
          </View>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Long Blink Max (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={longMax}
              onChangeText={setLongMax}
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Letter Separator (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={letterGap}
              onChangeText={setLetterGap}
            />
          </View>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Word Separator (ms)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={wordGap}
              onChangeText={setWordGap}
            />
          </View>
        </View>

        <View style={styles.inputGroupFull}>
          <Text style={styles.inputLabel}>Eye Aspect Ratio (EAR) Threshold</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={earThresh}
            onChangeText={setEarThresh}
          />
          <Text style={styles.helperText}>Lower values require tighter eye closure (default 0.22).</Text>
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveThresholds}>
          <Text style={styles.saveBtnText}>Save Thresholds</Text>
        </TouchableOpacity>
      </View>

      {/* Python ML Backend Service Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Cpu size={20} color="#008069" />
          <Text style={styles.cardTitle}>Detection server</Text>
        </View>
        <Text style={styles.cardDesc}>
          Connects the front camera frame stream to the FastAPI + MediaPipe + Random Forest ML service over WebSocket.
        </Text>

        <View style={styles.inputGroupFull}>
          <Text style={styles.inputLabel}>WebSocket Endpoint (ws://...)</Text>
          <TextInput
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            value={pyUrl}
            onChangeText={setPyUrl}
            placeholder="ws://10.0.2.2:8765/ws/blink"
            placeholderTextColor="#667781"
          />
          <Text style={styles.helperText}>
            • Android Emulator: ws://10.0.2.2:8765/ws/blink{'\n'}
            • Physical Device on Wi-Fi: ws://YOUR_PC_IP:8765/ws/blink{'\n'}
            • Run 'start.bat' inside ml-service to launch the service.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.testBtn}
          onPress={handleTestPythonService}
          disabled={isTestingPy}
        >
          {isTestingPy ? (
            <RefreshCw size={16} color="#FFFFFF" />
          ) : (
            <CheckCircle2 size={16} color="#FFFFFF" />
          )}
          <Text style={styles.testBtnText}>
            {isTestingPy ? 'Testing Connection...' : 'Test ML Connection'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Accessibility & Feedback Settings */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <HelpCircle size={20} color="#22C55E" />
          <Text style={styles.cardTitle}>Accessibility & Feedback</Text>
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={styles.switchTitle}>Vibration Haptics</Text>
            <Text style={styles.switchSubtitle}>Vibrate device when dot or dash is recognized</Text>
          </View>
          <Switch
            value={settings.vibrateFeedback}
            onValueChange={(val) => settings.updateSetting('vibrateFeedback', val)}
            thumbColor={settings.vibrateFeedback ? '#008069' : '#667781'}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={styles.switchTitle}>Sound Feedback</Text>
            <Text style={styles.switchSubtitle}>Play acoustic beep on morse signal</Text>
          </View>
          <Switch
            value={settings.soundFeedback}
            onValueChange={(val) => settings.updateSetting('soundFeedback', val)}
            thumbColor={settings.soundFeedback ? '#008069' : '#667781'}
          />
        </View>
      </View>

      {/* Factory Reset */}
      <TouchableOpacity style={styles.resetBtn} onPress={handleResetDefaults}>
        <RotateCcw size={16} color="#EF4444" />
        <Text style={styles.resetBtnText}>Reset to Factory Defaults</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    backgroundColor: '#F0F2F5',
    borderRadius: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  cardTitle: {
    color: '#111B21',
    fontSize: 16,
    fontWeight: '700',
  },
  cardDesc: {
    color: '#667781',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  calResultBox: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  calResultText: {
    color: '#008069',
    fontSize: 12,
    fontWeight: '600',
  },
  calibrateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#008069',
    paddingVertical: 12,
    borderRadius: 8,
  },
  calibrateButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  inputCol: {
    flex: 1,
  },
  inputGroupFull: {
    marginBottom: 14,
  },
  inputLabel: {
    color: '#111B21',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#111B21',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#E9EDEF',
  },
  helperText: {
    color: '#667781',
    fontSize: 11,
    marginTop: 4,
  },
  saveBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#008069',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 4,
  },
  testBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E9EDEF',
  },
  switchInfo: {
    flex: 1,
    marginRight: 12,
  },
  switchTitle: {
    color: '#111B21',
    fontSize: 14,
    fontWeight: '600',
  },
  switchSubtitle: {
    color: '#667781',
    fontSize: 12,
    marginTop: 2,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  resetBtnText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
});

