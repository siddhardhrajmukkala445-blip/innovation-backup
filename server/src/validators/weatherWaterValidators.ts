import { z } from 'zod';
import { languageCodeSchema } from './farmerValidators';

const HAS_LETTER_REGEX = /\p{L}/u;
const INVALID_LOCATION_CHARS_REGEX = /[<>{}[\]$;]/;

export function isValidLocationText(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= 2 &&
    HAS_LETTER_REGEX.test(trimmed) &&
    !INVALID_LOCATION_CHARS_REGEX.test(trimmed)
  );
}

const optionalLocationField = (fieldLabel: string, maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine((val) => isValidLocationText(val), {
      message: `${fieldLabel} must be at least 2 characters and contain valid place-name letters.`,
    })
    .optional();

export const weatherQuerySchema = z
  .object({
    farmerId: z.string().trim().min(1).max(100).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    location: optionalLocationField('Location', 160),
    village: optionalLocationField('Village', 100),
    district: optionalLocationField('District', 100),
    state: optionalLocationField('State', 100),
    locationMode: z.enum(['profile', 'custom']).optional(),
    provider: z.enum(['open-meteo', 'imd']).optional(),
    demo: z.enum(['true', 'false']).optional(),
  })
  .strict()
  .refine(
    (data) =>
      (data.latitude === undefined && data.longitude === undefined) ||
      (data.latitude !== undefined && data.longitude !== undefined),
    {
      message: 'Both latitude and longitude must be provided together.',
    }
  );

export const waterAdviceSchema = z
  .object({
    farmerId: z.string().trim().min(1).max(100).optional(),
    crop: z.string().trim().min(1, 'Crop name is required.').max(100),
    cropStage: z.string().trim().min(1, 'Crop growth stage is required.').max(80),
    soilType: z.string().trim().min(1, 'Soil type is required.').max(80),
    irrigationMethod: z.string().trim().min(1, 'Irrigation method is required.').max(80),
    soilMoisturePercent: z.coerce.number().min(0).max(100).optional(),
    waterScarcity: z.boolean().optional().default(false),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    location: optionalLocationField('Location', 160),
    village: optionalLocationField('Village', 100),
    district: optionalLocationField('District', 100),
    state: optionalLocationField('State', 100),
    locationMode: z.enum(['profile', 'custom']).optional(),
    language: languageCodeSchema.default('en'),
  })
  .strict()
  .refine(
    (data) =>
      (data.latitude === undefined && data.longitude === undefined) ||
      (data.latitude !== undefined && data.longitude !== undefined),
    {
      message: 'Both latitude and longitude must be provided together.',
    }
  );

export type WeatherQueryInput = z.infer<typeof weatherQuerySchema>;
export type WaterAdviceInput = z.infer<typeof waterAdviceSchema>;
