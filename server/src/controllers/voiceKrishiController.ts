import type { Request, Response } from 'express';
import { bhashiniAdapter } from '../adapters/bhashiniAdapter';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { handleVoiceKrishiChat } from '../services/voiceKrishiService';
import { sendSuccess } from '../utils/apiResponse';
import {
  resolveUploadedAudioFormat,
  type SupportedAudioFormat,
} from '../utils/audioFormat';
import type {
  BhashiniAsrJsonInput,
  BhashiniTranslateInput,
  BhashiniTtsInput,
  VoiceKrishiChatInput,
} from '../validators/voiceKrishiValidators';

export async function postVoiceKrishiChat(req: Request, res: Response): Promise<Response> {
  const input = req.body as VoiceKrishiChatInput;
  const result = await handleVoiceKrishiChat(input);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function getBhashiniCapabilities(req: Request, res: Response): Promise<Response> {
  const forceRefresh = req.query.refresh === 'true';
  const report = await bhashiniAdapter.getCapabilities(forceRefresh);

  return sendSuccess({
    res,
    data: report,
    mode: report.mode,
    source: report.connected ? 'BHASHINI ULCA Pipeline Config' : 'BHASHINI Service Adapter (Fallback)',
    message: report.message,
  });
}

export async function postBhashiniAsr(req: Request, res: Response): Promise<Response> {
  const body = req.body as BhashiniAsrJsonInput;
  let audioBase64 = body.audioBase64?.trim() ?? '';
  let audioFormat: SupportedAudioFormat = body.audioFormat ?? 'webm';

  if (req.file) {
    audioFormat = resolveUploadedAudioFormat({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });
    audioBase64 = req.file.buffer.toString('base64');
  } else if (audioBase64) {
    const decoded = Buffer.from(audioBase64, 'base64');
    const maxBytes = env.MAX_UPLOAD_SIZE_MB * 1024 * 1024;
    if (decoded.byteLength > maxBytes) {
      throw new AppError(
        `Audio recording exceeds the maximum size of ${env.MAX_UPLOAD_SIZE_MB} MB.`,
        400,
        'UPLOAD_LIMIT_FILE_SIZE'
      );
    }
    const formatMimeMap: Record<SupportedAudioFormat, string> = {
      wav: 'audio/wav',
      webm: 'audio/webm',
      mp3: 'audio/mpeg',
      ogg: 'audio/ogg',
      mp4: 'audio/mp4',
    };
    audioFormat = resolveUploadedAudioFormat({
      buffer: decoded,
      mimetype: formatMimeMap[audioFormat],
    });
  }

  if (!audioBase64) {
    throw new AppError(
      'Audio file or base64 audio content is required for speech transcription.',
      400,
      'AUDIO_REQUIRED'
    );
  }

  const result = await bhashiniAdapter.transcribeAudio({
    audioBase64,
    sourceLanguage: body.sourceLanguage ?? 'en',
    audioFormat,
    samplingRate: body.samplingRate ?? 16000,
  });

  return sendSuccess({
    res,
    data: result,
    mode: 'live',
    source: `BHASHINI ASR (${result.pipelineId})`,
  });
}

export async function postBhashiniTranslate(req: Request, res: Response): Promise<Response> {
  const body = req.body as BhashiniTranslateInput;
  const result = await bhashiniAdapter.translateText(body);

  return sendSuccess({
    res,
    data: result,
    mode: 'live',
    source: `BHASHINI NMT (${result.pipelineId})`,
  });
}

export async function postBhashiniTts(req: Request, res: Response): Promise<Response> {
  const body = req.body as BhashiniTtsInput;
  const result = await bhashiniAdapter.synthesizeSpeech(body);

  return sendSuccess({
    res,
    data: result,
    mode: 'live',
    source: `BHASHINI TTS (${result.pipelineId})`,
  });
}
