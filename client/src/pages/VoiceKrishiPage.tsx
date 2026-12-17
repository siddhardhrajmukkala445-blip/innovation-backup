import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Mic3DOrb,
  ModulePageShell,
  SafetyDisclaimer,
  Skeleton,
} from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../hooks/useLanguage';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { ApiClientError } from '../services/api';
import {
  buildFarmerContextPayload,
  fetchBhashiniCapabilities,
  fetchFarmerConversations,
  isFarmerProfileComplete,
  sendVoiceKrishiChat,
  syncConversationHistoryToBackend,
  synthesizeWithBhashini,
  transcribeWithBhashini,
} from '../services/voiceKrishiService';
import type {
  BhashiniCapabilitiesReport,
  LanguageCode,
  VoiceKrishiChatTurn,
} from '../types';
import {
  checkMicrophonePermission,
  hasSupportedMediaRecorderFormat,
  isBrowserSpeechRecognitionSupported,
  isBrowserSpeechSynthesisSupported,
  isMediaRecorderSupported,
  playBase64Audio,
  resolveRecordedAudioMetadata,
  selectSupportedMediaRecorderMimeType,
  speakWithBrowserTts,
  startBrowserSpeechRecognition,
  stopBrowserTts,
  type MicPermissionState,
} from '../utils/browserSpeech';

const QUICK_PROMPTS_BY_LANG: Record<LanguageCode, string[]> = {
  en: [
    'How can I conserve irrigation water for my crop this week?',
    'What preventive care helps protect leaves after heavy humidity?',
    'How should I plan soil moisture checks before sowing?',
  ],
  te: [
    'ఈ వారం నా పంటకు నీటిని ఎలా పొదుపు చేయాలి?',
    'తేమ ఎక్కువగా ఉన్నప్పుడు ఆకులను ఎలా రక్షించుకోవాలి?',
    'విత్తే ముందు నేల తేమను ఎలా తనిఖీ చేయాలి?',
  ],
  hi: [
    'इस सप्ताह मेरी फसल में सिंचाई का पानी कैसे बचाया जाए?',
    'अधिक नमी के बाद पत्तियों की सुरक्षा के लिए क्या सावधानियां रखें?',
    'बुवाई से पहले मिट्टी की नमी की जांच कैसे करें?',
  ],
  ta: [
    'இந்த வாரம் என் பயிருக்கு பாசன நீரை எப்படி சேமிப்பது?',
    'அதிக ஈரப்பதத்திற்குப் பிறகு இலைகளை பாதுகாக்க என்ன செய்ய வேண்டும்?',
    'விதைப்பதற்கு முன் மண் ஈரப்பதத்தை எப்படி சரிபார்ப்பது?',
  ],
  kn: [
    'ಈ ವಾರ ನನ್ನ ಬೆಳೆಗೆ ನೀರನ್ನು ಹೇಗೆ ಉಳಿಸಬಹುದು?',
    'ಹೆಚ್ಚು ತೇವಾಂಶದ ನಂತರ ಎಲೆಗಳನ್ನು ರಕ್ಷಿಸಲು ಯಾವ ಮುನ್ನೆಚ್ಚರಿಕೆ ತೆಗೆದುಕೊಳ್ಳಬೇಕು?',
    'ಬಿತ್ತನೆಗೆ ಮೊದಲು ಮಣ್ಣಿನ ತೇವಾಂಶವನ್ನು ಹೇಗೆ ಪರಿಶೀಲಿಸಬೇಕು?',
  ],
};

export function VoiceKrishiPage() {
  const { language, t } = useLanguage();
  const { farmerProfile, hasCompletedOnboarding, ensureFarmerSynced, health } = useApp();

  const [question, setQuestion] = useState('');
  const [weatherNote, setWeatherNote] = useState('');
  const [chatHistory, setChatHistory] = useLocalStorage<VoiceKrishiChatTurn[]>(
    'rythuvani_voicekrishi_history',
    []
  );
  const [conversationId, setConversationId] = useLocalStorage<string | undefined>(
    'rythuvani_voicekrishi_conv_id',
    undefined
  );

  const [bhashiniCaps, setBhashiniCaps] = useState<BhashiniCapabilitiesReport | null>(null);
  const [capsLoading, setCapsLoading] = useState(true);
  const [micPermission, setMicPermission] = useState<MicPermissionState>('prompt');

  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [historySyncError, setHistorySyncError] = useState<string | null>(null);
  const [lastFailedTurn, setLastFailedTurn] = useState<{ text: string; turnId: string } | null>(
    null
  );

  const stopRecognitionRef = useRef<(() => void) | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioStopRef = useRef<(() => void) | null>(null);
  const convSyncInFlightRef = useRef<Promise<void> | null>(null);

  const chatHistoryRef = useRef(chatHistory);
  chatHistoryRef.current = chatHistory;
  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;
  const farmerProfileRef = useRef(farmerProfile);
  farmerProfileRef.current = farmerProfile;
  const languageRef = useRef(language);
  languageRef.current = language;
  const hasCompletedOnboardingRef = useRef(hasCompletedOnboarding);
  hasCompletedOnboardingRef.current = hasCompletedOnboarding;

  const geminiLive = Boolean(health?.capabilities.gemini.configured);
  const bhashiniAsrReady = Boolean(
    bhashiniCaps?.connected &&
      bhashiniCaps.tasks.asr.available &&
      bhashiniCaps.tasks.asr.supportedLanguages.includes(language)
  );
  const bhashiniTtsReady = Boolean(
    bhashiniCaps?.connected &&
      bhashiniCaps.tasks.tts.available &&
      bhashiniCaps.tasks.tts.supportedLanguages.includes(language)
  );

  useEffect(() => {
    let active = true;
    setCapsLoading(true);
    void fetchBhashiniCapabilities()
      .then((res) => {
        if (active) setBhashiniCaps(res.data);
      })
      .catch(() => {
        if (active) setBhashiniCaps(null);
      })
      .finally(() => {
        if (active) setCapsLoading(false);
      });

    void checkMicrophonePermission().then((state) => {
      if (active) setMicPermission(state);
    });

    return () => {
      active = false;
      stopRecognitionRef.current?.();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore stop errors on unmount
        }
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      stopBrowserTts();
      audioStopRef.current?.();
    };
  }, []);

  const syncConversationsWithBackend = useCallback(async () => {
    if (convSyncInFlightRef.current) {
      return convSyncInFlightRef.current;
    }

    const currentProfile = farmerProfileRef.current;
    const profileReady = hasCompletedOnboardingRef.current && isFarmerProfileComplete(currentProfile);
    if (!profileReady && !currentProfile.id) {
      return;
    }

    const task = (async () => {
      setHistorySyncError(null);

      try {
        let activeFarmerId = currentProfile.id;
        if (profileReady) {
          const synced = await ensureFarmerSynced({ throwOnError: true });
          if (synced?.id) {
            activeFarmerId = synced.id;
          }
        }

        if (!activeFarmerId) {
          return;
        }

        const res = await fetchFarmerConversations(activeFarmerId);
        const currentHistory = chatHistoryRef.current;
        const currentConvId = conversationIdRef.current;

        if (currentHistory.length === 0) {
          const latest = res.data[0];
          if (!latest || latest.messages.length === 0) return;
          setConversationId(latest.id);
          setChatHistory(
            latest.messages
              .filter((m): m is typeof m & { role: 'farmer' | 'assistant' } => m.role !== 'system')
              .map((m, idx) => ({
                id: `srv-${idx}-${m.createdAt}`,
                role: m.role,
                text: m.content,
                language: m.language,
                mode: m.mode,
                source: m.source,
                timestamp: m.createdAt,
              }))
          );
          return;
        }

        const hasMatchingServerConv = Boolean(
          currentConvId && res.data.some((conv) => conv.id === currentConvId)
        );

        if (!hasMatchingServerConv) {
          const recreated = await syncConversationHistoryToBackend(
            activeFarmerId,
            currentHistory,
            languageRef.current
          );
          if (recreated) {
            conversationIdRef.current = recreated.id;
            setConversationId(recreated.id);
          }
        }
      } catch (err) {
        setHistorySyncError(
          err instanceof Error
            ? err.message
            : 'Unable to synchronize VoiceKrishi conversation history with the server.'
        );
      } finally {
        convSyncInFlightRef.current = null;
      }
    })();

    convSyncInFlightRef.current = task;
    return task;
  }, [ensureFarmerSynced, setChatHistory, setConversationId]);

  useEffect(() => {
    void syncConversationsWithBackend();
  }, [syncConversationsWithBackend]);

  const stopAllSpeechOutput = useCallback(() => {
    stopBrowserTts();
    audioStopRef.current?.();
    audioStopRef.current = null;
    setSpeakingTurnId(null);
  }, []);

  const speakAnswer = useCallback(
    async (turnId: string, text: string, lang: LanguageCode) => {
      if (speakingTurnId === turnId) {
        stopAllSpeechOutput();
        return;
      }

      stopAllSpeechOutput();
      setSpeakingTurnId(turnId);

      if (bhashiniTtsReady) {
        try {
          const ttsRes = await synthesizeWithBhashini(text, lang);
          audioStopRef.current = playBase64Audio(
            ttsRes.data.audioBase64,
            ttsRes.data.mimeType,
            () => setSpeakingTurnId(null)
          );
          return;
        } catch {
          setVoiceNotice(
            'BHASHINI TTS failed for this message; falling back to browser speech.'
          );
        }
      }

      if (isBrowserSpeechSynthesisSupported()) {
        const started = speakWithBrowserTts(text, lang, () => setSpeakingTurnId(null));
        if (!started) {
          setSpeakingTurnId(null);
        }
      } else {
        setSpeakingTurnId(null);
        setVoiceNotice('Spoken output is unavailable in this browser. Text answer is shown below.');
      }
    },
    [bhashiniTtsReady, speakingTurnId, stopAllSpeechOutput]
  );

  const submitQuestion = useCallback(
    async (rawText: string, retryTurnId?: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      setChatError(null);
      setLastFailedTurn(null);
      setIsSending(true);

      const currentHistory = chatHistoryRef.current;
      const existingRetryTurn = retryTurnId
        ? currentHistory.find((turn) => turn.id === retryTurnId)
        : undefined;

      const userTurnId = existingRetryTurn ? existingRetryTurn.id : `user-${Date.now()}`;
      const userTurn: VoiceKrishiChatTurn = existingRetryTurn ?? {
        id: userTurnId,
        role: 'farmer',
        text: trimmed,
        language,
        mode: geminiLive ? 'live' : 'demo',
        timestamp: new Date().toISOString(),
      };

      const priorTurnsBeforeCurrent = existingRetryTurn
        ? currentHistory.filter((turn) => turn.id !== existingRetryTurn.id)
        : currentHistory;

      if (!existingRetryTurn) {
        setChatHistory((prev) => [...prev, userTurn]);
        setQuestion('');
      }

      try {
        let activeFarmer = farmerProfileRef.current;
        let activeFarmerId = activeFarmer.id;
        let activeConversationId = conversationIdRef.current;
        const shouldSyncFarmer =
          hasCompletedOnboardingRef.current && isFarmerProfileComplete(activeFarmer);

        if (shouldSyncFarmer && (!activeFarmerId || historySyncError)) {
          const synced = await ensureFarmerSynced({ throwOnError: true });
          if (synced?.id) {
            activeFarmer = synced;
            activeFarmerId = synced.id;
          }
          if (activeFarmerId && priorTurnsBeforeCurrent.length > 0 && !activeConversationId) {
            const recreated = await syncConversationHistoryToBackend(
              activeFarmerId,
              priorTurnsBeforeCurrent,
              language
            );
            if (recreated) {
              activeConversationId = recreated.id;
              setConversationId(recreated.id);
            }
          }
        }

        const response = await sendVoiceKrishiChat({
          ...(activeFarmerId ? { farmerId: activeFarmerId } : {}),
          ...(activeConversationId ? { conversationId: activeConversationId } : {}),
          language,
          message: trimmed,
          farmerContext: buildFarmerContextPayload(activeFarmer),
          ...(weatherNote.trim() ? { weatherContext: weatherNote.trim() } : {}),
        });

        const { reply, conversationId: nextConvId, farmerId: returnedFarmerId } = response.data;

        const assistantTurnId = `ai-${Date.now()}`;
        const assistantTurn: VoiceKrishiChatTurn = {
          id: assistantTurnId,
          role: 'assistant',
          text: reply.answer,
          language: reply.language,
          mode: response.meta.mode,
          source: response.meta.source,
          timestamp: response.meta.fetchedAt,
          structured: reply,
        };

        setChatHistory((prev) => [...prev, assistantTurn]);

        if (shouldSyncFarmer && !returnedFarmerId) {
          try {
            const recovered = await ensureFarmerSynced({ throwOnError: true });
            if (recovered?.id) {
              const recreated = await syncConversationHistoryToBackend(
                recovered.id,
                [...priorTurnsBeforeCurrent, userTurn, assistantTurn],
                language
              );
              if (recreated) {
                setConversationId(recreated.id);
              } else {
                setConversationId(undefined);
              }
              setHistorySyncError(null);
            }
          } catch (syncErr) {
            setHistorySyncError(
              syncErr instanceof Error
                ? syncErr.message
                : 'Message received, but backend conversation synchronization failed.'
            );
          }
        } else {
          if (nextConvId) {
            setConversationId(nextConvId);
          }
          setHistorySyncError(null);
        }

        if (autoSpeak) {
          void speakAnswer(assistantTurnId, reply.answer, reply.language);
        }
      } catch (err) {
        const message =
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Failed to contact VoiceKrishi assistant. Please check your connection and try again.';
        setChatError(message);
        setLastFailedTurn({ text: trimmed, turnId: userTurnId });
      } finally {
        setIsSending(false);
      }
    },
    [
      autoSpeak,
      ensureFarmerSynced,
      geminiLive,
      historySyncError,
      isSending,
      language,
      setChatHistory,
      setConversationId,
      speakAnswer,
      weatherNote,
    ]
  );

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  const startSpeechRecognitionFallback = useCallback(
    (fallbackNotice: string) => {
      if (!isBrowserSpeechRecognitionSupported()) {
        setVoiceNotice(
          'BHASHINI ASR is not configured and browser speech recognition is unavailable here. Please type your question below.'
        );
        return;
      }

      setVoiceNotice(fallbackNotice);
      setIsListening(true);
      stopRecognitionRef.current = startBrowserSpeechRecognition(
        language,
        (transcript) => {
          setQuestion(transcript);
        },
        (errMessage) => {
          if (errMessage.toLowerCase().includes('denied')) {
            setMicPermission('denied');
          }
          setVoiceNotice(errMessage);
        },
        () => {
          setIsListening(false);
          stopRecognitionRef.current = null;
        }
      );
    },
    [language]
  );

  const handleToggleMic = async () => {
    setVoiceNotice(null);

    if (isListening) {
      stopRecognitionRef.current?.();
      stopRecognitionRef.current = null;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    const canRecordForBhashini =
      bhashiniAsrReady && isMediaRecorderSupported() && hasSupportedMediaRecorderFormat();

    if (!canRecordForBhashini) {
      if (micPermission === 'denied') {
        setVoiceNotice(
          'Microphone permission denied. Allow microphone access in browser settings or type your question using text input.'
        );
        return;
      }

      const fallbackMessage =
        bhashiniAsrReady && isMediaRecorderSupported() && !hasSupportedMediaRecorderFormat()
          ? 'Browser audio recording format is unsupported here; using browser speech recognition fallback.'
          : 'Using browser speech recognition fallback (BHASHINI server-side speech is not connected).';

      startSpeechRecognitionFallback(fallbackMessage);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission('unsupported');
      setVoiceNotice('Microphone is not supported in this browser. Please use the text input below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setMicPermission('granted');

      const selectedMime = selectSupportedMediaRecorderMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = selectedMime
          ? new MediaRecorder(stream, { mimeType: selectedMime })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      let detectedChunkMime: string | undefined;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          if (!detectedChunkMime && event.data.type) {
            detectedChunkMime = event.data.type;
          }
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsListening(false);
        setVoiceNotice('Audio recording failed on this device. Please type your question below.');
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        if (chunks.length === 0) {
          setVoiceNotice('No audio was captured. Please hold or speak longer, or type below.');
          return;
        }

        const resolvedAudioMeta = resolveRecordedAudioMetadata({
          recorderMimeType: recorder.mimeType,
          chunkMimeType: detectedChunkMime,
          selectedMimeType: selectedMime,
        });

        if (!resolvedAudioMeta) {
          setVoiceNotice(
            'Recorded audio format is not supported by BHASHINI ASR. Please type your question below.'
          );
          return;
        }

        const blob = new Blob(chunks, { type: resolvedAudioMeta.mimeType });
        setIsTranscribing(true);
        void transcribeWithBhashini(blob, language)
          .then((res) => {
            setQuestion(res.data.transcript);
          })
          .catch((err) => {
            setVoiceNotice(
              err instanceof Error
                ? `BHASHINI ASR fallback: ${err.message} Please type your question below.`
                : 'BHASHINI transcription failed. Please use text input.'
            );
          })
          .finally(() => setIsTranscribing(false));
      };

      recorder.start();
      setIsListening(true);
    } catch (err) {
      const errName =
        err instanceof DOMException
          ? err.name
          : typeof err === 'object' && err !== null && 'name' in err
            ? String((err as { name?: unknown }).name)
            : '';

      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setMicPermission('unsupported');
        setVoiceNotice('No microphone was found on this device. Please type your question below.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setVoiceNotice(
          'Microphone is currently busy in another app. Close other audio apps or type your question below.'
        );
      } else {
        setMicPermission('denied');
        setVoiceNotice(
          'Microphone permission denied. Allow microphone access in browser settings or type your question using text input.'
        );
      }
      setIsListening(false);
    }
  };

  const handleClearHistory = () => {
    stopAllSpeechOutput();
    setChatHistory([]);
    setConversationId(undefined);
    setChatError(null);
    setHistorySyncError(null);
    setLastFailedTurn(null);
  };

  const micPermissionLabel: Record<MicPermissionState, string> = {
    granted: 'Mic Allowed',
    prompt: 'Mic Ready (Asks Permission)',
    denied: 'Mic Blocked',
    unsupported: 'Mic Unsupported',
  };

  return (
    <ModulePageShell
      moduleId="voice-krishi"
      badgeVariant={geminiLive ? 'live' : 'demo'}
      badgeText={geminiLive ? `Gemini Live · ${language.toUpperCase()}` : t.status.demoMode}
    >
      <SafetyDisclaimer
        message={
          geminiLive
            ? t.guardrails.chemicalSafetyNote
            : `${t.guardrails.noFakeAiNote} ${t.guardrails.chemicalSafetyNote}`
        }
        variant={geminiLive ? 'info' : 'warning'}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Conversation & Voice Column */}
        <div className="space-y-5 lg:col-span-2">
          <Card className="space-y-4">
            {/* Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-agri-100 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={geminiLive ? 'live' : 'demo'}>
                  Gemini AI: {geminiLive ? 'LIVE' : 'DEMO'}
                </Badge>
                <Badge variant={bhashiniCaps?.connected ? 'live' : 'demo'}>
                  BHASHINI:{' '}
                  {capsLoading
                    ? 'Checking...'
                    : bhashiniCaps?.connected
                      ? 'CONNECTED'
                      : 'BROWSER FALLBACK'}
                </Badge>
                <Badge
                  variant={
                    micPermission === 'granted'
                      ? 'live'
                      : micPermission === 'denied'
                        ? 'error'
                        : 'neutral'
                  }
                >
                  {micPermissionLabel[micPermission]}
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoSpeak((prev) => !prev)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                    autoSpeak
                      ? 'border-agri-600 bg-agri-600 text-white'
                      : 'border-agri-200 bg-white text-slate-700 hover:bg-agri-50'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Auto-Speak: {autoSpeak ? 'ON' : 'OFF'}</span>
                </button>
                {chatHistory.length > 0 ? (
                  <Button variant="ghost" size="sm" onClick={handleClearHistory}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Honest BHASHINI Fallback Message */}
            {!capsLoading && !bhashiniCaps?.connected ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <span className="font-bold">BHASHINI Not Connected: </span>
                  <span>
                    {bhashiniCaps?.message ??
                      'BHASHINI credentials are unavailable. Text chat works normally and browser speech fallback is used where supported.'}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Prominent 3D Voice Input Control */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-agri-200 bg-gradient-to-b from-agri-50/90 to-white px-5 py-7 text-center shadow-inner">
              <button
                type="button"
                onClick={() => void handleToggleMic()}
                disabled={isTranscribing || isSending}
                aria-pressed={isListening}
                aria-label={t.dashboard.tapToSpeak}
                className="group rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-agri-300 disabled:opacity-50"
              >
                <Mic3DOrb active={isListening} size="lg" />
              </button>
              <p className="mt-4 text-sm font-bold text-agri-950">
                {isTranscribing
                  ? 'Transcribing speech...'
                  : isListening
                    ? 'Listening... Tap to Stop'
                    : bhashiniAsrReady
                      ? `Tap to Speak (BHASHINI ASR · ${language.toUpperCase()})`
                      : `${t.dashboard.tapToSpeak} (Browser Fallback · ${language.toUpperCase()})`}
              </p>
              {voiceNotice ? (
                <p className="mt-1.5 max-w-lg text-xs font-medium text-amber-900">{voiceNotice}</p>
              ) : null}
            </div>

            {/* Text Input Fallback (Always Functional) */}
            <form onSubmit={handleFormSubmit} className="space-y-2.5">
              <label className="block text-sm font-semibold text-slate-800">
                Ask in {language.toUpperCase()} (Text Input Always Available)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Type your farming question here..."
                  disabled={isSending}
                  className="min-h-[48px] flex-1 rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                />
                <Button type="submit" size="lg" disabled={!question.trim() || isSending}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{isSending ? t.common.loading : t.common.submit}</span>
                </Button>
              </div>
            </form>

            {/* Backend Conversation Sync Error */}
            {historySyncError ? (
              <ErrorState
                title="Conversation Synchronization Failed"
                message={historySyncError}
                onRetry={() => void syncConversationsWithBackend()}
              />
            ) : null}

            {/* Error State */}
            {chatError ? (
              <ErrorState
                title="VoiceKrishi Request Failed"
                message={chatError}
                onRetry={
                  lastFailedTurn
                    ? () => void submitQuestion(lastFailedTurn.text, lastFailedTurn.turnId)
                    : undefined
                }
              />
            ) : null}

            {/* Conversation History */}
            <div className="space-y-3 pt-2">
              <h2 className="text-base font-bold text-agri-950">Conversation History</h2>

              {chatHistory.length === 0 && !isSending ? (
                <EmptyState
                  title="Start a farming conversation"
                  description="Tap the microphone or type a question above. Your farm profile context will be included automatically."
                />
              ) : (
                <div className="space-y-3">
                  {chatHistory.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-2xl border p-4 ${
                        turn.role === 'farmer'
                          ? 'ml-4 border-agri-300 bg-agri-600 text-white sm:ml-10'
                          : 'mr-2 border-agri-200 bg-white text-slate-900 sm:mr-8'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-bold ${
                            turn.role === 'farmer' ? 'text-agri-100' : 'text-agri-800'
                          }`}
                        >
                          {turn.role === 'farmer'
                            ? farmerProfile.name || 'Farmer'
                            : 'VoiceKrishi'}
                          {' · '}
                          {turn.language.toUpperCase()}
                        </span>
                        <div className="flex items-center gap-2">
                          {turn.role === 'assistant' ? (
                            <>
                              <Badge variant={turn.mode === 'live' ? 'live' : 'demo'}>
                                {turn.mode === 'live' ? 'LIVE AI' : 'DEMO NOTICE'}
                              </Badge>
                              <button
                                type="button"
                                onClick={() =>
                                  void speakAnswer(turn.id, turn.text, turn.language)
                                }
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-agri-200 bg-agri-50 px-2.5 py-1 text-xs font-semibold text-agri-900 hover:bg-agri-100"
                              >
                                {speakingTurnId === turn.id ? (
                                  <>
                                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Stop</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Listen</span>
                                  </>
                                )}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>

                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                        {turn.text}
                      </p>

                      {turn.structured ? (
                        <div className="mt-3 space-y-2.5 border-t border-agri-100 pt-3 text-xs">
                          {turn.structured.recommendations.length > 0 ? (
                            <div className="space-y-1">
                              <p className="flex items-center gap-1 font-bold text-agri-800">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Recommendations
                              </p>
                              <ul className="list-disc space-y-1 pl-5 text-slate-700">
                                {turn.structured.recommendations.map((rec) => (
                                  <li key={rec}>{rec}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {turn.structured.warnings.length > 0 ? (
                            <div className="space-y-1 rounded-xl bg-amber-50 p-2.5 text-amber-950">
                              <p className="flex items-center gap-1 font-bold">
                                <ShieldAlert className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                                Warnings &amp; Uncertainty
                              </p>
                              <ul className="list-disc space-y-0.5 pl-5">
                                {turn.structured.warnings.map((warn) => (
                                  <li key={warn}>{warn}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {turn.structured.sources.length > 0 ? (
                            <p className="text-[11px] text-slate-500">
                              <strong>Sources:</strong> {turn.structured.sources.join(' · ')}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))}

                  {isSending ? (
                    <div className="mr-8 rounded-2xl border border-agri-200 bg-white p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-agri-700">
                        <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Preparing response in {language.toUpperCase()}...</span>
                      </div>
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="mt-2 h-4 w-3/5" />
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Sidebar: Farmer Context, Language Capabilities & Quick Prompts */}
        <div className="space-y-5">
          <Card className="space-y-3">
            <div className="flex items-center gap-2 border-b border-agri-100 pb-2.5">
              <User className="h-4 w-4 text-agri-700" aria-hidden="true" />
              <h2 className="text-sm font-bold text-agri-950">Active Farmer Context</h2>
            </div>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Crop</dt>
                <dd className="font-semibold text-slate-900">
                  {farmerProfile.mainCrop || 'Not set'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Soil</dt>
                <dd className="font-semibold text-slate-900">{farmerProfile.soilType}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Irrigation</dt>
                <dd className="font-semibold text-slate-900">{farmerProfile.irrigationMethod}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Location</dt>
                <dd className="font-semibold text-slate-900">
                  {[farmerProfile.district, farmerProfile.state].filter(Boolean).join(', ') ||
                    'Not set'}
                </dd>
              </div>
            </dl>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Optional Weather / Field Note
              </label>
              <input
                type="text"
                value={weatherNote}
                onChange={(e) => setWeatherNote(e.target.value)}
                placeholder="e.g., Light rain yesterday"
                className="min-h-[40px] w-full rounded-xl border border-agri-200 px-3 py-1.5 text-xs focus:border-agri-600 focus:outline-none"
              />
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-agri-950">BHASHINI Task Verification</h2>
              <button
                type="button"
                onClick={() => {
                  setCapsLoading(true);
                  void fetchBhashiniCapabilities()
                    .then((res) => setBhashiniCaps(res.data))
                    .finally(() => setCapsLoading(false));
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Recheck</span>
              </button>
            </div>
            {capsLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : bhashiniCaps ? (
              <ul className="space-y-2 text-xs">
                {(['asr', 'translation', 'tts'] as const).map((taskKey) => {
                  const task = bhashiniCaps.tasks[taskKey];
                  return (
                    <li key={taskKey} className="rounded-xl bg-agri-50/70 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase text-agri-900">{taskKey}</span>
                        <Badge variant={task.available ? 'live' : 'demo'}>
                          {task.available ? task.supportedLanguages.join(', ') : 'Fallback'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">{task.note}</p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">Unable to load BHASHINI capabilities.</p>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-sm font-bold text-agri-950">
              Quick Prompts ({language.toUpperCase()})
            </h2>
            <div className="space-y-2">
              {QUICK_PROMPTS_BY_LANG[language].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setQuestion(prompt)}
                  className="w-full rounded-xl border border-agri-200 bg-agri-50/60 p-3 text-left text-xs font-semibold text-agri-900 transition-colors hover:bg-agri-100"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </ModulePageShell>
  );
}
