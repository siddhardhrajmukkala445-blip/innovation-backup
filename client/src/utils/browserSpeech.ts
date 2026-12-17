import type { LanguageCode } from '../types';

const BCP47_MAP: Record<LanguageCode, string> = {
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  en: 'en-IN',
};

export function toBcp47Locale(language: LanguageCode): string {
  return BCP47_MAP[language] ?? 'en-IN';
}

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function checkMicrophonePermission(): Promise<MicPermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }
  if (!navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'microphone' as PermissionName,
    });
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state;
    }
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isBrowserSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isBrowserSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function startBrowserSpeechRecognition(
  language: LanguageCode,
  onTranscript: (text: string) => void,
  onError: (message: string) => void,
  onEnd: () => void
): () => void {
  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    onError('Browser speech recognition is not supported here. Please use the text input.');
    onEnd();
    return () => undefined;
  }

  const recognition = new Recognition();
  recognition.lang = toBcp47Locale(language);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      onTranscript(transcript);
    } else {
      onError('No speech detected. Please speak clearly or type your question.');
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      onError('Microphone permission was denied. Please allow microphone access or use text input.');
    } else if (event.error === 'no-speech') {
      onError('No speech heard. Please try again or type your question.');
    } else {
      onError(`Voice input error (${event.error}). Please use text input.`);
    }
  };

  recognition.onend = () => {
    onEnd();
  };

  try {
    recognition.start();
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Unable to start browser voice input.');
    onEnd();
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore stop errors
    }
  };
}

export function speakWithBrowserTts(
  text: string,
  language: LanguageCode,
  onEnd?: () => void
): boolean {
  if (!isBrowserSpeechSynthesisSupported()) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = toBcp47Locale(language);
  utterance.rate = 0.95;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopBrowserTts(): void {
  if (isBrowserSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function playBase64Audio(
  base64: string,
  mimeType: string,
  onEnd?: () => void
): () => void {
  const audio = new Audio(`data:${mimeType};base64,${base64}`);
  if (onEnd) {
    audio.onended = onEnd;
    audio.onerror = onEnd;
  }
  void audio.play().catch(() => {
    onEnd?.();
  });
  return () => {
    audio.pause();
    audio.currentTime = 0;
  };
}

export type SupportedClientAudioFormat = 'webm' | 'wav' | 'mp3' | 'ogg' | 'mp4';

export interface ResolvedRecordedAudioMeta {
  mimeType: string;
  audioFormat: SupportedClientAudioFormat;
  extension: string;
}

export const PREFERRED_MEDIA_RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/wav',
  'audio/mpeg',
] as const;

export function normalizeClientAudioMimeType(rawMimeType?: string): string {
  const base = (rawMimeType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/x-wav' || base === 'audio/wave') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  return base;
}

export function resolveAudioMetaFromMimeType(
  rawMimeType?: string
): ResolvedRecordedAudioMeta | null {
  const trimmed = rawMimeType?.trim();
  const normalized = normalizeClientAudioMimeType(trimmed);

  switch (normalized) {
    case 'audio/webm':
      return {
        mimeType: trimmed || 'audio/webm',
        audioFormat: 'webm',
        extension: 'webm',
      };
    case 'audio/wav':
      return {
        mimeType: trimmed || 'audio/wav',
        audioFormat: 'wav',
        extension: 'wav',
      };
    case 'audio/mpeg':
      return {
        mimeType: trimmed || 'audio/mpeg',
        audioFormat: 'mp3',
        extension: 'mp3',
      };
    case 'audio/ogg':
      return {
        mimeType: trimmed || 'audio/ogg',
        audioFormat: 'ogg',
        extension: 'ogg',
      };
    case 'audio/mp4':
      return {
        mimeType: trimmed || 'audio/mp4',
        audioFormat: 'mp4',
        extension: 'mp4',
      };
    default:
      return null;
  }
}

export function isMediaRecorderSupported(): boolean {
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined';
}

export function selectSupportedMediaRecorderMimeType(): string | undefined {
  if (!isMediaRecorderSupported() || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  return PREFERRED_MEDIA_RECORDER_MIME_TYPES.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function hasSupportedMediaRecorderFormat(): boolean {
  if (!isMediaRecorderSupported()) {
    return false;
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return true;
  }
  return selectSupportedMediaRecorderMimeType() !== undefined;
}

export function resolveRecordedAudioMetadata(params: {
  recorderMimeType?: string;
  chunkMimeType?: string;
  selectedMimeType?: string;
}): ResolvedRecordedAudioMeta | null {
  const candidates = [params.recorderMimeType, params.chunkMimeType, params.selectedMimeType];
  for (const candidate of candidates) {
    if (!candidate?.trim()) continue;
    const resolved = resolveAudioMetaFromMimeType(candidate);
    if (resolved) {
      return resolved;
    }
  }
  return null;
}
