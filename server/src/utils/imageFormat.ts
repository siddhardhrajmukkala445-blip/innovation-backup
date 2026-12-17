import path from 'path';
import { AppError } from '../middleware/errorHandler';

export const ALLOWED_CANONICAL_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export type SupportedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

const IMAGE_MIME_ALIASES: Record<string, SupportedImageMimeType> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/x-png': 'image/png',
  'image/webp': 'image/webp',
};

const AMBIGUOUS_MIME_TYPES = new Set([
  '',
  'application/octet-stream',
  'binary/octet-stream',
  'image/*',
]);

const ALLOWED_IMAGE_EXTENSIONS: Record<string, SupportedImageMimeType> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export function normalizeImageMimeType(mimetype?: string | null): string {
  const base = (mimetype ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  return IMAGE_MIME_ALIASES[base] ?? base;
}

export function isAmbiguousImageMimeType(mimetype?: string | null): boolean {
  const base = (mimetype ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  return AMBIGUOUS_MIME_TYPES.has(base);
}

export function getAllowedImageExtension(originalname?: string | null): string | null {
  const ext = path.extname(originalname ?? '').trim().toLowerCase();
  return ext in ALLOWED_IMAGE_EXTENSIONS ? ext : null;
}

export function isAllowedImageUploadCandidate(params: {
  mimetype?: string | null;
  originalname?: string | null;
}): boolean {
  const normalized = normalizeImageMimeType(params.mimetype);
  if (ALLOWED_CANONICAL_IMAGE_MIME_TYPES.has(normalized)) {
    return true;
  }

  // Mobile browsers or gallery pickers sometimes omit MIME or send application/octet-stream
  // for camera JPEGs/PNGs/WebPs. Only accept these when the filename has an allowed image extension;
  // actual file signature bytes are verified immediately after upload.
  if (isAmbiguousImageMimeType(params.mimetype) && getAllowedImageExtension(params.originalname)) {
    return true;
  }

  return false;
}

export function detectImageMimeFromBuffer(buffer: Buffer): SupportedImageMimeType | null {
  if (!buffer || buffer.length === 0) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function resolveUploadedImageMimeType(params: {
  buffer: Buffer;
  mimetype?: string | null;
  originalname?: string | null;
}): SupportedImageMimeType {
  if (params.buffer.length === 0) {
    throw new AppError(
      'Uploaded image file is empty. Please choose a valid JPEG, PNG, or WebP photo.',
      400,
      'EMPTY_IMAGE_FILE'
    );
  }

  const detected = detectImageMimeFromBuffer(params.buffer);
  if (!detected) {
    throw new AppError(
      'Invalid or corrupted image file. Please upload a valid JPEG, PNG, or WebP image.',
      400,
      'INVALID_IMAGE_FILE'
    );
  }

  // Verify declared non-ambiguous MIME is allowed (defense in depth)
  const normalized = normalizeImageMimeType(params.mimetype);
  if (
    !isAmbiguousImageMimeType(params.mimetype) &&
    !ALLOWED_CANONICAL_IMAGE_MIME_TYPES.has(normalized)
  ) {
    throw new AppError(
      `Unsupported image file type (${params.mimetype}). Allowed types: JPEG, PNG, WebP.`,
      400,
      'UNSUPPORTED_IMAGE_TYPE'
    );
  }

  // Return signature-verified MIME type so downstream Gemini/storage metadata matches actual file bytes
  return detected;
}
