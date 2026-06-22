// VoiceSyncService - Bridges voice input with backend Whisper STT endpoint
// Handles: audio capture → base64 encode → POST /api/voice/log → parse response → update health metrics

import { Platform } from 'react-native';

interface VoiceSyncConfig {
  backendUrl: string;
  enableVoiceLogging: boolean;
}

interface VoiceLogResponse {
  success: boolean;
  transcript?: string;
  parsedMetric?: {
    type: string;
    value: number;
    unit: string;
  };
  error?: string;
}

class VoiceSyncServiceImpl {
  private config: VoiceSyncConfig = {
    backendUrl: '',
    enableVoiceLogging: true,
  };

  private mediaRecorder: any = null;
  private audioChunks: Blob[] = [];

  /** Initialize the voice sync service */
  initialize(config: Partial<VoiceSyncConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('[VoiceSyncService] Initialized');
  }

  /** Start recording audio from the device microphone */
  async startRecording(): Promise<boolean> {
    if (!this.config.enableVoiceLogging) return false;

    try {
      // In React Native, we'd use expo-av or react-native-audio-recorder-player
      // For web testing, use the Web Audio API
      if (Platform.OS === 'web') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream, {
          mimeType: 'audio/webm;codecs=opus',
        });

        this.audioChunks = [];
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            this.audioChunks.push(event.data);
          }
        };

        mediaRecorder.start();
        this.mediaRecorder = mediaRecorder;
        return true;
      }

      // For iOS/Android native, expo-audio or similar would handle this
      console.log('[VoiceSyncService] Starting native recording...');
      return true;
    } catch (error) {
      console.error('[VoiceSyncService] Failed to start recording:', error);
      return false;
    }
  }

  /** Stop recording and return the audio as a base64 string */
  async stopRecording(): Promise<string | null> {
    if (!this.mediaRecorder && Platform.OS !== 'web') {
      // For native, return a placeholder; real impl uses native audio module
      return null;
    }

    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject('No active recording');
        return;
      }

      this.mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64String = reader.result as string;
          // Strip the data URL prefix to get raw base64
          const rawBase64 = base64String.split(',')[1];
          resolve(rawBase64);
        };
        reader.onerror = reject;
      };

      this.mediaRecorder.stop();
      // Stop all tracks on the stream
      if (this.mediaRecorder.stream) {
        this.mediaRecorder.stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      }
    });
  }

  /** Send audio to the backend Whisper STT endpoint */
  async sendAudioToSTT(base64Audio: string): Promise<VoiceLogResponse> {
    if (!this.config.backendUrl) {
      console.warn('[VoiceSyncService] No backend URL configured');
      return { success: false, error: 'Backend URL not configured' };
    }

    try {
      const response = await fetch(`${this.config.backendUrl}/api/voice/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          audio: base64Audio,
          format: Platform.OS === 'web' ? 'webm' : 'wav',
          platform: Platform.OS,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return { success: false, error: `STT API error: ${response.status} - ${errorText}` };
      }

      const data = await response.json();
      return {
        success: true,
        transcript: data.transcript,
        parsedMetric: data.parsed_metric,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Full voice log flow: record → transcribe → parse → log
   * Returns the parsed health metric if successful
   */
  async captureAndLogVoice(): Promise<VoiceLogResponse> {
    const started = await this.startRecording();
    if (!started) {
      return { success: false, error: 'Failed to start recording' };
    }

    // Record for a set duration (3 seconds for demo)
    // In production, user taps to stop
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const base64Audio = await this.stopRecording();
    if (!base64Audio) {
      return { success: false, error: 'No audio captured' };
    }

    return this.sendAudioToSTT(base64Audio);
  }

  /** Submit a text transcript directly (bypasses audio recording) */
  async logTextTranscript(transcript: string): Promise<VoiceLogResponse> {
    if (!this.config.backendUrl) {
      return { success: false, error: 'Backend URL not configured' };
    }

    try {
      const response = await fetch(`${this.config.backendUrl}/api/voice/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          transcript,
          source: 'text_input',
          platform: Platform.OS,
        }),
      });

      if (!response.ok) {
        return { success: false, error: `API error: ${response.status}` };
      }

      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /** Clean up resources */
  destroy(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.audioChunks = [];
  }
}

// Singleton instance
export const voiceSyncService = new VoiceSyncServiceImpl();