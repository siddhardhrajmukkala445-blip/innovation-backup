import { ApiClientError, apiClient } from './api';
import type {
  ApiResponse,
  BhashiniCapabilitiesReport,
  FarmerProfile,
  LanguageCode,
  VoiceKrishiChatResponseData,
  VoiceKrishiChatTurn,
} from '../types';
import { resolveAudioMetaFromMimeType } from '../utils/browserSpeech';

export interface SendVoiceKrishiChatPayload {
  farmerId?: string;
  conversationId?: string;
  language: LanguageCode;
  message: string;
  farmerContext?: {
    displayName?: string;
    village?: string;
    district?: string;
    state?: string;
    landAreaAcres?: number;
    crop?: string;
    cropStage?: string;
    soilType?: string;
    irrigationMethod?: string;
  };
  weatherContext?: string;
}

export function buildFarmerContextPayload(profile: FarmerProfile) {
  const parsedAcres = Number(profile.landAreaAcres);
  return {
    ...(profile.name.trim() ? { displayName: profile.name.trim() } : {}),
    ...(profile.village.trim() ? { village: profile.village.trim() } : {}),
    ...(profile.district.trim() ? { district: profile.district.trim() } : {}),
    ...(profile.state.trim() ? { state: profile.state.trim() } : {}),
    ...(Number.isFinite(parsedAcres) && parsedAcres > 0 ? { landAreaAcres: parsedAcres } : {}),
    ...(profile.mainCrop.trim() ? { crop: profile.mainCrop.trim() } : {}),
    ...(profile.cropStage?.trim() ? { cropStage: profile.cropStage.trim() } : {}),
    ...(profile.soilType ? { soilType: profile.soilType } : {}),
    ...(profile.irrigationMethod ? { irrigationMethod: profile.irrigationMethod } : {}),
  };
}

export async function sendVoiceKrishiChat(
  payload: SendVoiceKrishiChatPayload
): Promise<ApiResponse<VoiceKrishiChatResponseData>> {
  return apiClient.post<VoiceKrishiChatResponseData>('/voice-krishi/chat', payload, {
    timeoutMs: 30000,
  });
}

export async function fetchBhashiniCapabilities(): Promise<
  ApiResponse<BhashiniCapabilitiesReport>
> {
  return apiClient.get<BhashiniCapabilitiesReport>('/voice-krishi/bhashini/capabilities');
}

const MAX_AUDIO_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function transcribeWithBhashini(
  audioBlob: Blob,
  sourceLanguage: LanguageCode
): Promise<ApiResponse<{ transcript: string; pipelineId: string; serviceId: string }>> {
  if (audioBlob.size === 0) {
    throw new Error('Recorded audio is empty. Please speak clearly and try again.');
  }
  if (audioBlob.size > MAX_AUDIO_UPLOAD_BYTES) {
    throw new Error('Recorded audio exceeds the 5 MB upload limit. Please keep recordings shorter.');
  }

  const resolvedMeta = audioBlob.type
    ? resolveAudioMetaFromMimeType(audioBlob.type)
    : { mimeType: 'audio/webm', audioFormat: 'webm' as const, extension: 'webm' };

  if (!resolvedMeta) {
    throw new Error(
      `Unsupported audio recording format (${audioBlob.type}). Please use WebM, WAV, MP3, OGG, or MP4 audio.`
    );
  }

  const formData = new FormData();
  formData.append('audio', audioBlob, `voice-input.${resolvedMeta.extension}`);
  formData.append('sourceLanguage', sourceLanguage);
  formData.append('audioFormat', resolvedMeta.audioFormat);
  return apiClient.upload('/voice-krishi/bhashini/asr', formData, { timeoutMs: 25000 });
}

export async function synthesizeWithBhashini(
  text: string,
  language: LanguageCode
): Promise<
  ApiResponse<{
    audioBase64: string;
    mimeType: string;
    pipelineId: string;
    serviceId: string;
  }>
> {
  return apiClient.post('/voice-krishi/bhashini/tts', { text, language }, { timeoutMs: 25000 });
}

export interface ServerFarmerProfileDTO {
  id: string;
  displayName: string;
  preferredLanguage: LanguageCode;
  village: string;
  district: string;
  state: string;
  landAreaAcres: number;
  crop: string;
  cropStage?: string;
  soilType: string;
  irrigationMethod: string;
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface ServerConversationDTO {
  id: string;
  farmerId: string;
  module: string;
  language: LanguageCode;
  messages: Array<{
    role: 'farmer' | 'assistant' | 'system';
    content: string;
    language: LanguageCode;
    mode: 'live' | 'demo';
    source?: string;
    createdAt: string;
  }>;
}

export function isFarmerProfileComplete(profile: FarmerProfile): boolean {
  const parsedAcres = Number(profile.landAreaAcres);
  return Boolean(
    profile.name.trim() &&
      profile.village.trim() &&
      profile.district.trim() &&
      profile.state.trim() &&
      profile.mainCrop.trim() &&
      Number.isFinite(parsedAcres) &&
      parsedAcres > 0 &&
      parsedAcres <= 1000
  );
}

export function serverDtoToFarmerProfile(dto: ServerFarmerProfileDTO): FarmerProfile {
  return {
    id: dto.id,
    name: dto.displayName,
    village: dto.village,
    district: dto.district,
    state: dto.state,
    landAreaAcres: String(dto.landAreaAcres),
    mainCrop: dto.crop,
    ...(dto.cropStage ? { cropStage: dto.cropStage } : {}),
    soilType: dto.soilType as FarmerProfile['soilType'],
    irrigationMethod: dto.irrigationMethod as FarmerProfile['irrigationMethod'],
    preferredLanguage: dto.preferredLanguage,
    updatedAt: dto.updatedAt,
  };
}

function buildFarmerApiBody(profile: FarmerProfile) {
  if (!isFarmerProfileComplete(profile)) {
    throw new Error('Please complete all required farm profile details before saving.');
  }

  return {
    displayName: profile.name.trim(),
    preferredLanguage: profile.preferredLanguage,
    village: profile.village.trim(),
    district: profile.district.trim(),
    state: profile.state.trim(),
    landAreaAcres: Number(profile.landAreaAcres),
    crop: profile.mainCrop.trim(),
    ...(profile.cropStage?.trim() ? { cropStage: profile.cropStage.trim() } : {}),
    soilType: profile.soilType,
    irrigationMethod: profile.irrigationMethod,
  };
}

function isFarmerMissingError(err: unknown): boolean {
  return (
    err instanceof ApiClientError &&
    (err.code === 'FARMER_NOT_FOUND' || err.code === 'INVALID_FARMER_ID' || err.status === 404)
  );
}

export async function syncFarmerProfileToBackend(
  profile: FarmerProfile
): Promise<{ response: ApiResponse<ServerFarmerProfileDTO>; recreated: boolean }> {
  const body = buildFarmerApiBody(profile);

  if (profile.id) {
    try {
      const response = await apiClient.put<ServerFarmerProfileDTO>(`/farmers/${profile.id}`, body);
      return { response, recreated: false };
    } catch (err) {
      if (isFarmerMissingError(err)) {
        const response = await apiClient.post<ServerFarmerProfileDTO>('/farmers', body);
        return { response, recreated: true };
      }
      throw err;
    }
  }

  const response = await apiClient.post<ServerFarmerProfileDTO>('/farmers', body);
  return { response, recreated: false };
}

export async function verifyOrRecoverFarmerProfile(
  profile: FarmerProfile
): Promise<{ response: ApiResponse<ServerFarmerProfileDTO>; recovered: boolean } | null> {
  if (!isFarmerProfileComplete(profile)) {
    return null;
  }

  if (!profile.id) {
    const response = await apiClient.post<ServerFarmerProfileDTO>(
      '/farmers',
      buildFarmerApiBody(profile)
    );
    return { response, recovered: true };
  }

  try {
    const existing = await apiClient.get<ServerFarmerProfileDTO>(`/farmers/${profile.id}`);
    const dto = existing.data;
    const localDiffersFromServer =
      dto.displayName !== profile.name.trim() ||
      dto.preferredLanguage !== profile.preferredLanguage ||
      dto.village !== profile.village.trim() ||
      dto.district !== profile.district.trim() ||
      dto.state !== profile.state.trim() ||
      Number(dto.landAreaAcres) !== Number(profile.landAreaAcres) ||
      dto.crop !== profile.mainCrop.trim() ||
      (dto.cropStage ?? '') !== (profile.cropStage?.trim() ?? '') ||
      dto.soilType !== profile.soilType ||
      dto.irrigationMethod !== profile.irrigationMethod;

    if (localDiffersFromServer) {
      const synced = await syncFarmerProfileToBackend(profile);
      return { response: synced.response, recovered: synced.recreated };
    }

    return { response: existing, recovered: false };
  } catch (err) {
    if (isFarmerMissingError(err)) {
      const response = await apiClient.post<ServerFarmerProfileDTO>(
        '/farmers',
        buildFarmerApiBody(profile)
      );
      return { response, recovered: true };
    }
    throw err;
  }
}

export async function fetchFarmerConversations(
  farmerId: string
): Promise<ApiResponse<ServerConversationDTO[]>> {
  return apiClient.get<ServerConversationDTO[]>(`/conversations/${farmerId}?module=voice-krishi`);
}

export async function syncConversationHistoryToBackend(
  farmerId: string,
  turns: VoiceKrishiChatTurn[],
  fallbackLanguage: LanguageCode
): Promise<ServerConversationDTO | null> {
  const recentTurns = turns
    .filter((turn) => (turn.role === 'farmer' || turn.role === 'assistant') && turn.text.trim())
    .slice(-12);

  if (recentTurns.length === 0) {
    return null;
  }

  let nextConversationId: string | undefined;
  let latestConversation: ServerConversationDTO | null = null;

  for (const turn of recentTurns) {
    const content = turn.text.trim().slice(0, 4000);
    if (!content) continue;

    const source = (
      turn.source || (turn.role === 'farmer' ? 'VoiceKrishi UI' : 'VoiceKrishi Recovery')
    ).slice(0, 120);

    const res = await apiClient.post<ServerConversationDTO>(`/conversations/${farmerId}`, {
      ...(nextConversationId ? { conversationId: nextConversationId } : {}),
      module: 'voice-krishi',
      language: turn.language || fallbackLanguage,
      role: turn.role,
      content,
      source,
    });

    nextConversationId = res.data.id;
    latestConversation = res.data;
  }

  return latestConversation;
}
