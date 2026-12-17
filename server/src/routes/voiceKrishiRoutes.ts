import { Router } from 'express';
import {
  getBhashiniCapabilities,
  postBhashiniAsr,
  postBhashiniTranslate,
  postBhashiniTts,
  postVoiceKrishiChat,
} from '../controllers/voiceKrishiController';
import { audioUpload } from '../middleware/upload';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  bhashiniAsrJsonSchema,
  bhashiniTranslateSchema,
  bhashiniTtsSchema,
  voiceKrishiChatSchema,
} from '../validators/voiceKrishiValidators';

const voiceKrishiRoutes = Router();

voiceKrishiRoutes.post(
  '/voice-krishi/chat',
  validateRequest({ body: voiceKrishiChatSchema }),
  asyncHandler(postVoiceKrishiChat)
);

voiceKrishiRoutes.get(
  '/voice-krishi/bhashini/capabilities',
  asyncHandler(getBhashiniCapabilities)
);

voiceKrishiRoutes.post(
  '/voice-krishi/bhashini/asr',
  audioUpload.single('audio'),
  validateRequest({ body: bhashiniAsrJsonSchema }),
  asyncHandler(postBhashiniAsr)
);

voiceKrishiRoutes.post(
  '/voice-krishi/bhashini/translate',
  validateRequest({ body: bhashiniTranslateSchema }),
  asyncHandler(postBhashiniTranslate)
);

voiceKrishiRoutes.post(
  '/voice-krishi/bhashini/tts',
  validateRequest({ body: bhashiniTtsSchema }),
  asyncHandler(postBhashiniTts)
);

export default voiceKrishiRoutes;
