import { z } from 'zod';
import { SUPPORTED_AUDIO_FORMATS } from '../utils/audioFormat';
import { languageCodeSchema } from './farmerValidators';

export const farmerContextSchema = z
  .object({
    displayName: z.string().trim().max(100).optional(),
    village: z.string().trim().max(100).optional(),
    district: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    landAreaAcres: z.coerce.number().positive().max(1000).optional(),
    crop: z.string().trim().max(100).optional(),
    cropStage: z.string().trim().max(80).optional(),
    soilType: z.string().trim().max(80).optional(),
    irrigationMethod: z.string().trim().max(80).optional(),
  })
  .strict();

export const voiceKrishiChatSchema = z
  .object({
    farmerId: z.string().trim().min(1).max(100).optional(),
    conversationId: z.string().trim().min(1).max(100).optional(),
    language: languageCodeSchema.default('en'),
    message: z.string().trim().min(1, 'Question is required.').max(2000),
    farmerContext: farmerContextSchema.optional(),
    weatherContext: z.string().trim().max(500).optional(),
  })
  .strict();

export const bhashiniAsrJsonSchema = z
  .object({
    audioBase64: z.string().trim().min(1).optional(),
    sourceLanguage: languageCodeSchema.default('en'),
    audioFormat: z.enum(SUPPORTED_AUDIO_FORMATS).default('webm'),
    samplingRate: z.coerce.number().int().min(8000).max(48000).default(16000),
  })
  .strict();

export const bhashiniTranslateSchema = z
  .object({
    text: z.string().trim().min(1, 'Text is required.').max(4000),
    sourceLanguage: languageCodeSchema,
    targetLanguage: languageCodeSchema,
  })
  .strict();

export const bhashiniTtsSchema = z
  .object({
    text: z.string().trim().min(1, 'Text is required.').max(2000),
    language: languageCodeSchema.default('en'),
    gender: z.enum(['female', 'male']).default('female'),
  })
  .strict();

export type VoiceKrishiChatInput = z.infer<typeof voiceKrishiChatSchema>;
export type BhashiniAsrJsonInput = z.infer<typeof bhashiniAsrJsonSchema>;
export type BhashiniTranslateInput = z.infer<typeof bhashiniTranslateSchema>;
export type BhashiniTtsInput = z.infer<typeof bhashiniTtsSchema>;
