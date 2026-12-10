import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';
import { Eye, Radio } from 'lucide-react-native';

export default function SplashScreen() {
  const router = useRouter();
  const { user, isInitialized, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isInitialized || isLoading) return;

    const timer = setTimeout(() => {
      if (user) {
        router.replace('/home');
      } else {
        router.replace('/login');
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [user, isInitialized, isLoading]);

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <View style={styles.iconCircle}>
          <Eye size={48} color="#22D3EE" />
          <View style={styles.radioIndicator}>
            <Radio size={20} color="#6366F1" />
          </View>
        </View>

        <Text style={styles.title}>EyeBlink Morse</Text>
        <Text style={styles.subtitle}>Real-Time Hands-Free Communication</Text>

        {/* Visual Morse Code Decoration: .... . .-.. .-.. --- (HELLO) */}
        <View style={styles.morseCodePill}>
          <Text style={styles.morseDecoration}>••••  •  •—••  •—••  ———</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <ActivityIndicator size="small" color="#6366F1" />
        <Text style={styles.loadingText}>Initializing Computer Vision & Firebase...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1020',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  logoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#151D32',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#6366F1',
    position: 'relative',
    marginBottom: 24,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  radioIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#0B1020',
    borderRadius: 12,
    padding: 2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
  },
  morseCodePill: {
    marginTop: 20,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  morseDecoration: {
    color: '#22D3EE',
    fontFamily: 'monospace',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 2,
  },
  footer: {
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
});

