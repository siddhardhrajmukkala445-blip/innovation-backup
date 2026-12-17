import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { env } from '../config/env';
import {
  ALLOWED_CANONICAL_AUDIO_MIME_TYPES,
  normalizeAudioMimeType,
} from '../utils/audioFormat';
import {
  ALLOWED_CANONICAL_IMAGE_MIME_TYPES,
  getAllowedImageExtension,
  isAllowedImageUploadCandidate,
  normalizeImageMimeType,
} from '../utils/imageFormat';
import { AppError } from './errorHandler';

export const ALLOWED_IMAGE_MIME_TYPES = ALLOWED_CANONICAL_IMAGE_MIME_TYPES;

const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'rythuvani-ai-uploads');

function ensureTempUploadDir(): string {
  if (!fs.existsSync(TEMP_UPLOAD_DIR)) {
    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
  }
  return TEMP_UPLOAD_DIR;
}

function createMemoryUploadMiddleware(
  allowedMimeTypes: Set<string>,
  label: string,
  normalizeMime: (mimetype: string) => string = (m) => m.split(';')[0]?.trim().toLowerCase() ?? ''
) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
      files: 1,
    },
    fileFilter: (_req, file, callback) => {
      const normalized = normalizeMime(file.mimetype);
      if (allowedMimeTypes.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(
        new AppError(
          `Unsupported ${label} file type (${file.mimetype}). Allowed: ${Array.from(
            allowedMimeTypes
          ).join(', ')}.`,
          400,
          'UNSUPPORTED_FILE_TYPE'
        )
      );
    },
  });
}

export const tempImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => {
      callback(null, ensureTempUploadDir());
    },
    filename: (_req, file, callback) => {
      const ext = getAllowedImageExtension(file.originalname) ?? '.img';
      callback(null, `crop-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
    },
  }),
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (
      isAllowedImageUploadCandidate({
        mimetype: file.mimetype,
        originalname: file.originalname,
      })
    ) {
      callback(null, true);
      return;
    }
    callback(
      new AppError(
        `Unsupported image file type (${file.mimetype || 'unknown'}). Allowed types: JPEG, PNG, WebP.`,
        400,
        'UNSUPPORTED_IMAGE_TYPE'
      )
    );
  },
});

export const imageUpload = createMemoryUploadMiddleware(
  ALLOWED_IMAGE_MIME_TYPES,
  'image',
  normalizeImageMimeType
);
export const audioUpload = createMemoryUploadMiddleware(
  ALLOWED_CANONICAL_AUDIO_MIME_TYPES,
  'audio',
  normalizeAudioMimeType
);
