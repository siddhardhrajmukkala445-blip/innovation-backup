import path from 'path';
import { AppError } from '../middleware/errorHandler';

export const SUPPORTED_AUDIO_FORMATS = ['wav', 'webm', 'mp3', 'ogg', 'mp4'] as const;
export type SupportedAudioFormat = (typeof SUPPORTED_AUDIO_FORMATS)[number];

export const ALLOWED_CANONICAL_AUDIO_MIME_TYPES = new Set<string>([
  'audio/webm',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
]);

const MIME_TO_AUDIO_FORMAT: Record<string, SupportedAudioFormat> = {
  'audio/webm': 'webm',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
};

const EXT_TO_AUDIO_FORMAT: Record<string, SupportedAudioFormat> = {
  '.webm': 'webm',
  '.wav': 'wav',
  '.wave': 'wav',
  '.mp3': 'mp3',
  '.mpeg': 'mp3',
  '.ogg': 'ogg',
  '.oga': 'ogg',
  '.opus': 'ogg',
  '.mp4': 'mp4',
  '.m4a': 'mp4',
};

/**
 * Normalizes a Content-Type / MIME type string by stripping parameters (such as `;codecs=opus`),
 * lowercasing, and collapsing common browser aliases to canonical audio MIME types.
 */
export function normalizeAudioMimeType(rawMimeType?: string): string {
  const mediaType = (rawMimeType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (mediaType === 'audio/x-wav' || mediaType === 'audio/wave') {
    return 'audio/wav';
  }
  if (mediaType === 'audio/mp3') {
    return 'audio/mpeg';
  }
  if (mediaType === 'audio/x-m4a' || mediaType === 'audio/m4a') {
    return 'audio/mp4';
  }
  return mediaType;
}

export function isAllowedAudioMimeType(rawMimeType?: string): boolean {
  const normalized = normalizeAudioMimeType(rawMimeType);
  return ALLOWED_CANONICAL_AUDIO_MIME_TYPES.has(normalized);
}

export function audioFormatFromMimeType(rawMimeType?: string): SupportedAudioFormat | null {
  const normalized = normalizeAudioMimeType(rawMimeType);
  return MIME_TO_AUDIO_FORMAT[normalized] ?? null;
}

function hasKnownNonAudioSignature(buffer: Buffer): boolean {
  if (buffer.length >= 4) {
    // PNG
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return true;
    }
    // PDF (%PDF)
    if (buffer.toString('ascii', 0, 4) === '%PDF') {
      return true;
    }
    // GIF (GIF8)
    if (buffer.toString('ascii', 0, 4) === 'GIF8') {
      return true;
    }
    // ZIP (PK\x03\x04)
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
      return true;
    }
  }
  if (buffer.length >= 3) {
    // JPEG
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return true;
    }
  }
  return false;
}

/**
 * Inspects container magic bytes to detect the actual audio container format.
 * Returns null if the buffer does not begin with a recognized container signature.
 */
export function detectAudioFormatFromBuffer(buffer: Buffer): SupportedAudioFormat | null {
  if (buffer.length < 2) {
    return null;
  }

  // RIFF....WAVE -> WAV
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return 'wav';
  }

  // OggS -> OGG
  if (buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS') {
    return 'ogg';
  }

  // EBML (0x1A 0x45 0xDF 0xA3) -> WebM / Matroska
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return 'webm';
  }

  // ISO Base Media File Format (....ftyp) -> MP4 / M4A (e.g. Safari MediaRecorder)
  if (buffer.length >= 8 && buffer.toString('ascii', 4, 8) === 'ftyp') {
    return 'mp4';
  }

  // ID3v2 header or MPEG audio frame sync -> MP3
  if (buffer.length >= 3 && buffer.toString('ascii', 0, 3) === 'ID3') {
    return 'mp3';
  }
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0 && (buffer[1] & 0x06) !== 0) {
    return 'mp3';
  }

  return null;
}

/**
 * Resolves the authoritative audio format from file bytes, normalized MIME type, and filename.
 * Rejects empty uploads and non-audio file signatures.
 */
export function resolveUploadedAudioFormat(params: {
  buffer: Buffer;
  mimetype?: string;
  originalname?: string;
}): SupportedAudioFormat {
  const { buffer, mimetype, originalname } = params;

  if (!buffer || buffer.length === 0) {
    throw new AppError('Uploaded audio recording is empty.', 400, 'EMPTY_AUDIO_FILE');
  }

  if (hasKnownNonAudioSignature(buffer)) {
    throw new AppError(
      'Uploaded file content does not match a supported audio format.',
      400,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  const detectedContainer = detectAudioFormatFromBuffer(buffer);
  if (detectedContainer) {
    return detectedContainer;
  }

  const fromMime = audioFormatFromMimeType(mimetype);
  if (fromMime) {
    return fromMime;
  }

  if (originalname) {
    const ext = path.extname(originalname).toLowerCase();
    const fromExt = EXT_TO_AUDIO_FORMAT[ext];
    if (fromExt) {
      return fromExt;
    }
  }

  throw new AppError(
    `Unsupported audio format (${mimetype || 'unknown'}). Supported: ${SUPPORTED_AUDIO_FORMATS.join(', ')}.`,
    400,
    'UNSUPPORTED_FILE_TYPE'
  );
}
