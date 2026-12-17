export type SupportedClientImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export const MAX_CROP_IMAGE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_CROP_IMAGE_ACCEPT =
  'image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

const IMAGE_MIME_ALIASES: Record<string, SupportedClientImageMime> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/x-png': 'image/png',
  'image/webp': 'image/webp',
};

const AMBIGUOUS_CLIENT_MIME_TYPES = new Set([
  '',
  'application/octet-stream',
  'binary/octet-stream',
  'image/*',
]);

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export function normalizeClientImageMime(mimetype?: string | null): string {
  const base = (mimetype ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  return IMAGE_MIME_ALIASES[base] ?? base;
}

export function hasAllowedCropImageExtension(filename?: string | null): boolean {
  const lower = (filename ?? '').trim().toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function detectClientImageSignature(
  bytes: Uint8Array
): SupportedClientImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp';
  }

  return null;
}

export async function validateSelectedCropImage(
  file: File
): Promise<
  | { valid: true; detectedMime: SupportedClientImageMime }
  | { valid: false; error: string }
> {
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'Selected image file is empty (0 bytes). Please choose a valid JPEG, PNG, or WebP photo.',
    };
  }

  if (file.size > MAX_CROP_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image is too large. Maximum allowed size is 5 MB.',
    };
  }

  const rawBaseMime = (file.type ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const normalizedMime = normalizeClientImageMime(file.type);
  const isCanonicalSupported =
    normalizedMime === 'image/jpeg' ||
    normalizedMime === 'image/png' ||
    normalizedMime === 'image/webp';

  if (!isCanonicalSupported) {
    const isAmbiguous = AMBIGUOUS_CLIENT_MIME_TYPES.has(rawBaseMime);
    if (!isAmbiguous || !hasAllowedCropImageExtension(file.name)) {
      return {
        valid: false,
        error: 'Unsupported image format. Please choose a JPEG, JPG, PNG, or WebP photo.',
      };
    }
  }

  try {
    const headerSlice = file.slice(0, 16);
    const buffer =
      typeof headerSlice.arrayBuffer === 'function'
        ? await headerSlice.arrayBuffer()
        : await new Response(headerSlice).arrayBuffer();
    const detectedMime = detectClientImageSignature(new Uint8Array(buffer));
    if (!detectedMime) {
      return {
        valid: false,
        error:
          'Selected file does not look like a valid JPEG, PNG, or WebP image. Please choose another photo.',
      };
    }
    return { valid: true, detectedMime };
  } catch {
    return {
      valid: false,
      error: 'Could not read the selected image file. Please try choosing the photo again.',
    };
  }
}
