import { env } from '../config/env';
import type {
  ConversationMessageDTO,
  DataMode,
  FarmerProfileDTO,
  LanguageCode,
  VoiceKrishiStructuredReply,
} from '../types';
import type { VoiceKrishiChatInput } from '../validators/voiceKrishiValidators';
import { AppError } from '../middleware/errorHandler';
import {
  appendFarmerConversationMessage,
  getFarmerConversations,
} from './conversationService';
import { getFarmerProfileById } from './farmerService';
import { askAgricultureAssistant, isGeminiLiveEnabled } from './geminiService';

const DEMO_UNCONFIGURED_NOTICES: Record<LanguageCode, VoiceKrishiStructuredReply> = {
  en: {
    language: 'en',
    answer:
      '[DEMO MODE — Live AI Not Configured] Your question was received, and text chat history is active. Live Gemini AI responses require GEMINI_API_KEY on the backend server. RythuVani AI does not fabricate synthetic AI advice when live AI is unavailable.',
    recommendations: [
      'Configure GEMINI_API_KEY in your server environment to receive live personalized agricultural answers.',
      'For urgent crop pest, disease, or chemical questions, consult your nearest Krishi Vigyan Kendra (KVK) or local agriculture officer.',
    ],
    warnings: [
      'No live Gemini AI call was executed (DEMO MODE active).',
      'Never apply chemical pesticides or dosages without guidance from a licensed agriculture specialist.',
    ],
    sources: ['RythuVani AI Demo Mode Notice (No Live AI Execution)'],
  },
  te: {
    language: 'te',
    answer:
      '[డెమో మోడ్ — లైవ్ AI కాన్ఫిగర్ కాలేదు] మీ ప్రశ్న నమోదైంది. లైవ్ Gemini AI సమాధానాల కోసం సర్వర్‌లో GEMINI_API_KEY అవసరం. లైవ్ AI లేని సమయంలో RythuVani AI నకిలీ AI సలహాలను సృష్టించదు.',
    recommendations: [
      'లైవ్ వ్యవసాయ సలహాల కోసం బ్యాక్‌ఎండ్‌లో GEMINI_API_KEY ని కాన్ఫిగర్ చేయండి.',
      'అత్యవసర పంట సమస్యల కోసం సమీప కృషి విజ్ఞాన కేంద్రం (KVK) లేదా వ్యవసాయ అధికారిని సంప్రదించండి.',
    ],
    warnings: [
      'లైవ్ Gemini AI కనెక్ట్ కాలేదు (డెమో మోడ్).',
      'నిపుణుల సూచన లేకుండా రసాయన పురుగుమందుల మోతాదులను ఉపయోగించవద్దు.',
    ],
    sources: ['RythuVani AI డెమో మోడ్ నోటీసు (లైవ్ AI కనెక్ట్ కాలేదు)'],
  },
  hi: {
    language: 'hi',
    answer:
      '[डेमो मोड — लाइव AI कॉन्फ़िगर नहीं है] आपका प्रश्न प्राप्त हो गया है। लाइव Gemini AI उत्तरों के लिए सर्वर पर GEMINI_API_KEY आवश्यक है। लाइव AI उपलब्ध न होने पर RythuVani AI नकली उत्तर नहीं बनाता।',
    recommendations: [
      'लाइव कृषि सलाह के लिए सर्वर पर्यावरण में GEMINI_API_KEY सेट करें।',
      'तुरंत फसल या कीट सहायता के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि अधिकारी से संपर्क करें।',
    ],
    warnings: [
      'लाइव Gemini AI कनेक्ट नहीं है (डेमो मोड सक्रिय)।',
      'बिना कृषि विशेषज्ञ की सलाह के रासायनिक कीटनाशक खुराक का उपयोग न करें।',
    ],
    sources: ['RythuVani AI डेमो मोड सूचना (कोई लाइव AI कॉल नहीं)'],
  },
  ta: {
    language: 'ta',
    answer:
      '[டெமோ நிலை — நேரடி AI இணைக்கப்படவில்லை] உங்கள் கேள்வி பெறப்பட்டது. நேரடி Gemini AI பதில்களுக்கு சர்வரில் GEMINI_API_KEY தேவை. நேரடி AI இல்லாதபோது RythuVani AI போலியான பதில்களை உருவாக்காது.',
    recommendations: [
      'நேரடி வேளாண் ஆலோசனைக்கு சர்வரில் GEMINI_API_KEY அமைக்கவும்.',
      'அவசர பயிர் பிரச்சனைகளுக்கு அருகிலுள்ள KVK அல்லது வேளாண் அதிகாரியை அணுகவும்.',
    ],
    warnings: [
      'நேரடி Gemini AI இணைக்கப்படவில்லை (டெமோ நிலை).',
      'அங்கீகரிக்கப்பட்ட வேளாண் நிபுணர் ஆலோசனையின்றி ரசாயன அளவுகளைப் பயன்படுத்த வேண்டாம்.',
    ],
    sources: ['RythuVani AI டெமோ அறிவிப்பு (நேரடி AI இல்லை)'],
  },
  kn: {
    language: 'kn',
    answer:
      '[ಡೆಮೊ ಮೋಡ್ — ಲೈವ್ AI ಕಾನ್ಫಿಗಳಾಗಿಲ್ಲ] ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಲೈವ್ Gemini AI ಉತ್ತರಗಳಿಗೆ ಸರ್ವರ್‌ನಲ್ಲಿ GEMINI_API_KEY ಅಗತ್ಯವಿದೆ. ಲೈವ್ AI ಇಲ್ಲದಿದ್ದಾಗ RythuVani AI ನಕಲಿ ಉತ್ತರಗಳನ್ನು ಸೃಷ್ಟಿಸುವುದಿಲ್ಲ.',
    recommendations: [
      'ಲೈವ್ ಕೃಷಿ ಸಲಹೆಗಾಗಿ ಸರ್ವರ್‌ನಲ್ಲಿ GEMINI_API_KEY ಅನ್ನು ಹೊಂದಿಸಿ.',
      'ತುರ್ತು ಬೆಳೆ ಸಮಸ್ಯೆಗಳಿಗೆ ಹತ್ತಿರದ ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರ (KVK) ಅಥವಾ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.',
    ],
    warnings: [
      'ಲೈವ್ Gemini AI ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ (ಡೆಮೊ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ).',
      'ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆಯಿಲ್ಲದೆ ರಾಸಾಯನಿಕ ಪ್ರಮಾಣಗಳನ್ನು ಬಳಸಬೇಡಿ.',
    ],
    sources: ['RythuVani AI ಡೆಮೊ ಮೋಡ್ ಸೂಚನೆ (ಲೈವ್ AI ಇಲ್ಲ)'],
  },
};

export interface VoiceKrishiChatResponseData {
  reply: VoiceKrishiStructuredReply;
  conversationId?: string;
  farmerId?: string;
  persistedHistory: boolean;
  model?: string;
}

export async function handleVoiceKrishiChat(input: VoiceKrishiChatInput): Promise<{
  data: VoiceKrishiChatResponseData;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  let farmerProfile: FarmerProfileDTO | null = null;
  let resolvedFarmerId: string | undefined;
  let recentHistory: ConversationMessageDTO[] = [];

  if (input.farmerId) {
    try {
      const profileResult = await getFarmerProfileById(input.farmerId);
      farmerProfile = profileResult.data;
      resolvedFarmerId = farmerProfile.id;

      const convResult = await getFarmerConversations(resolvedFarmerId, {
        module: 'voice-krishi',
        limit: 5,
      });
      const activeConv = input.conversationId
        ? convResult.data.find((c) => c.id === input.conversationId)
        : convResult.data[0];
      if (activeConv) {
        recentHistory = activeConv.messages;
      }
    } catch {
      // Do not fail chat if a local/stale farmerId is absent in volatile Demo Mode
      resolvedFarmerId = undefined;
    }
  }

  let reply: VoiceKrishiStructuredReply;
  let mode: DataMode;
  let source: string;
  let disclaimer: string | undefined;
  let modelUsed: string | undefined;

  if (isGeminiLiveEnabled()) {
    reply = await askAgricultureAssistant({
      question: input.message,
      language: input.language,
      farmerProfile,
      farmerContext: input.farmerContext,
      weatherContext: input.weatherContext,
      recentHistory,
    });
    mode = 'live';
    source = `Google Gemini (${env.GEMINI_MODEL})`;
    modelUsed = env.GEMINI_MODEL;
  } else {
    reply = DEMO_UNCONFIGURED_NOTICES[input.language];
    mode = 'demo';
    source = 'Demo Mode Notice (Gemini API Not Configured)';
    disclaimer =
      'DEMO MODE: GEMINI_API_KEY is not configured or DEMO_MODE=true. No synthetic AI answer was fabricated.';
  }

  let conversationId = resolvedFarmerId ? input.conversationId : undefined;
  let persistedHistory = false;

  if (resolvedFarmerId) {
    let userTurn;
    try {
      userTurn = await appendFarmerConversationMessage(resolvedFarmerId, {
        conversationId,
        module: 'voice-krishi',
        language: input.language,
        role: 'farmer',
        content: input.message,
        source: 'VoiceKrishi UI',
      });
    } catch (error) {
      if (
        conversationId &&
        error instanceof AppError &&
        (error.code === 'CONVERSATION_NOT_FOUND' || error.code === 'INVALID_CONVERSATION_ID')
      ) {
        userTurn = await appendFarmerConversationMessage(resolvedFarmerId, {
          module: 'voice-krishi',
          language: input.language,
          role: 'farmer',
          content: input.message,
          source: 'VoiceKrishi UI',
        });
      } else {
        throw error;
      }
    }
    conversationId = userTurn.data.id;

    const assistantTurn = await appendFarmerConversationMessage(resolvedFarmerId, {
      conversationId,
      module: 'voice-krishi',
      language: input.language,
      role: 'assistant',
      content: reply.answer,
      source,
    });
    conversationId = assistantTurn.data.id;
    persistedHistory = assistantTurn.persisted;
  }

  return {
    data: {
      reply,
      ...(conversationId ? { conversationId } : {}),
      ...(resolvedFarmerId ? { farmerId: resolvedFarmerId } : {}),
      persistedHistory,
      ...(modelUsed ? { model: modelUsed } : {}),
    },
    mode,
    source,
    persisted: persistedHistory,
    ...(disclaimer ? { disclaimer } : {}),
  };
}
