import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { Camera as CameraIcon, RefreshCw, AlertTriangle } from 'lucide-react-native';

interface CameraPreviewProps {
  facing?: CameraType;
  children?: React.ReactNode;
  onCameraReady?: () => void;
  cameraRef?: React.RefObject<CameraView | null>;
}

export const CameraPreview: React.FC<CameraPreviewProps> = ({
  facing = 'front',
  children,
  onCameraReady,
  cameraRef: externalCameraRef,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [isReady, setIsReady] = useState(false);
  const internalCameraRef = useRef<CameraView>(null);
  const cameraRef = externalCameraRef || internalCameraRef;

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.infoText}>Requesting camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centerContainer}>
        <AlertTriangle size={48} color="#EF4444" />
        <Text style={styles.errorTitle}>Camera Permission Required</Text>
        <Text style={styles.errorDescription}>
          EyeBlink Morse requires front camera access to track eye movements and translate blinks into Morse code.
        </Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Camera Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        onCameraReady={() => {
          setIsReady(true);
          onCameraReady?.();
        }}
      >
        {children}
      </CameraView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1020',
  },
  camera: {
    flex: 1,
    width: '100%',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0B1020',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  infoText: {
    color: '#94A3B8',
    marginTop: 12,
    fontSize: 14,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  errorDescription: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 12,
    lineHeight: 20,
  },
  permissionButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
});

