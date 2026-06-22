// VoiceButton Component
// Floating microphone button with waveform animation for voice-first logging
// Now integrated with backend Whisper STT endpoint via VoiceSyncService

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { voiceSyncService } from '../services/VoiceSyncService';

interface VoiceButtonProps {
  onVoiceResult?: (transcription: string, metric?: { type: string; value: number; unit: string }) => void;
  backendUrl?: string;
}

// Simple pulsing circle animation
const PulseCircle: React.FC<{ active: boolean; delay: number }> = ({ active, delay }) => {
  const anim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (active) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      anim.setValue(0);
    }
  }, [active, delay]);

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.3],
  });

  const opacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0],
  });

  return (
    <Animated.View
      style={[
        styles.pulse,
        {
          transform: [{ scale }],
          opacity,
        },
      ]}
    />
  );
};

const WaveformBar: React.FC<{ active: boolean; height: number }> = ({ active, height }) => {
  const anim = React.useRef(new Animated.Value(height)).current;

  React.useEffect(() => {
    if (active) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: height * 2.5,
            duration: 400 + Math.random() * 300,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: height,
            duration: 400 + Math.random() * 300,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      anim.setValue(height);
    }
  }, [active, height]);

  return (
    <Animated.View
      style={[
        styles.waveBar,
        {
          height: anim,
          backgroundColor: active ? colors.emerald : colors.textMuted,
        },
      ]}
    />
  );
};

export const VoiceButton: React.FC<VoiceButtonProps> = ({ onVoiceResult, backendUrl }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Initialize the voice sync service with backend URL
  React.useEffect(() => {
    if (backendUrl) {
      voiceSyncService.initialize({ backendUrl });
    }
  }, [backendUrl]);

  const handlePress = useCallback(async () => {
    if (isProcessing) return;

    if (isListening) {
      // Stop listening and send to backend
      setIsListening(false);
      setIsProcessing(true);
      setTranscription('Processing...');

      try {
        // Stop recording and get audio
        const base64Audio = await voiceSyncService.stopRecording();

        if (base64Audio) {
          // Send to backend Whisper STT endpoint
          const result = await voiceSyncService.sendAudioToSTT(base64Audio);

          if (result.success && result.transcript) {
            setTranscription(result.transcript);
            onVoiceResult?.(result.transcript, result.parsedMetric);
          } else {
            setTranscription('Could not process voice. Please try again.');
          }
        } else {
          // Fallback: send transcript directly as text input
          // For testing without mic, use text input
          setTranscription('');
        }
      } catch (error) {
        setTranscription('Error processing voice input');
        console.error('[VoiceButton] Processing error:', error);
      } finally {
        setIsProcessing(false);
      }
    } else {
      // Start listening
      setIsListening(true);
      setTranscription('');
      const started = await voiceSyncService.startRecording();
      if (!started) {
        // Fallback for environments without microphone access
        setIsListening(false);
        setTranscription('Microphone not available');
      }
    }
  }, [isListening, isProcessing, onVoiceResult]);

  // Direct text transcript submission (used for testing without audio)
  const submitTranscript = useCallback(async (text: string) => {
    setIsProcessing(true);
    setTranscription('Sending...');

    try {
      const result = await voiceSyncService.logTextTranscript(text);
      if (result.success && result.transcript) {
        setTranscription(result.transcript);
        onVoiceResult?.(result.transcript, result.parsedMetric);
      } else {
        setTranscription('Could not process input');
      }
    } catch {
      setTranscription('Error sending to backend');
    } finally {
      setIsProcessing(false);
    }
  }, [onVoiceResult]);

  return (
    <View style={styles.container}>
      {/* Transcription preview */}
      {transcription ? (
        <View style={[
          styles.transcriptionContainer,
          transcription.includes('Error') && styles.transcriptionError,
        ]}>
          <Text style={styles.transcriptionText}>{transcription}</Text>
          {isProcessing && <Text style={styles.processingDots}>...</Text>}
        </View>
      ) : null}

      {/* Waveform visualization */}
      {isListening && (
        <View style={styles.waveformContainer}>
          {[8, 12, 6, 16, 10, 14, 8].map((h, i) => (
            <WaveformBar key={i} active={isListening} height={h} />
          ))}
        </View>
      )}

      {/* Pulsing background rings */}
      {[0, 400, 800].map((delay, i) => (
        <PulseCircle key={i} active={isListening} delay={delay} />
      ))}

      {/* Main button */}
      <TouchableOpacity
        style={[
          styles.button,
          isListening && styles.buttonActive,
          isProcessing && styles.buttonProcessing,
        ]}
        onPress={handlePress}
        activeOpacity={0.8}
        disabled={isProcessing}
      >
        <Text style={[styles.micIcon, isListening && styles.micIconActive]}>
          {isProcessing ? '⏳' : isListening ? '◼' : '🎤'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.hint}>
        {isProcessing ? 'Processing...' : isListening ? 'Tap to stop' : 'Tap to log'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  button: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    zIndex: 10,
  },
  buttonActive: {
    backgroundColor: colors.emerald,
    borderColor: colors.emeraldLight,
  },
  buttonProcessing: {
    backgroundColor: colors.amber,
    borderColor: colors.amberLight,
  },
  micIcon: {
    fontSize: 24,
  },
  micIconActive: {
    fontSize: 20,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  pulse: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.emerald,
    top: spacing.lg - 8,
  },
  transcriptionContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    maxWidth: 300,
  },
  transcriptionError: {
    borderWidth: 1,
    borderColor: colors.red + '40',
  },
  transcriptionText: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
  },
  processingDots: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: spacing.lg,
    height: 40,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
    minHeight: 4,
  },
});