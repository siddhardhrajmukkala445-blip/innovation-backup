import { z } from 'zod';

export const languageCodeSchema = z.enum(['te', 'hi', 'ta', 'kn', 'en']);

export const moduleIdSchema = z.enum([
  'voice-krishi',
  'jal-advisor',
  'crop-doctor',
  'weather-mitra',
  'market-mitra',
  'scheme-mitra',
  'gram-udyam',
]);

export const coordinatesSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .strict();

export const createFarmerSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Display name is required.').max(100),
    preferredLanguage: languageCodeSchema.default('en'),
    village: z.string().trim().min(1, 'Village is required.').max(100),
    district: z.string().trim().min(1, 'District is required.').max(100),
    state: z.string().trim().min(1, 'State is required.').max(100),
    coordinates: coordinatesSchema.optional(),
    landAreaAcres: z.coerce.number().positive('Land area must be greater than 0.').max(1000),
    crop: z.string().trim().min(1, 'Crop is required.').max(100),
    cropStage: z.string().trim().max(80).optional(),
    soilType: z.string().trim().min(1, 'Soil type is required.').max(80),
    irrigationMethod: z.string().trim().min(1, 'Irrigation method is required.').max(80),
  })
  .strict();

export const updateFarmerSchema = createFarmerSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update.' }
);

export const farmerIdParamSchema = z
  .object({
    id: z.string().trim().min(1, 'Farmer ID is required.').max(100),
  })
  .strict();

export type CreateFarmerInput = z.infer<typeof createFarmerSchema>;
export type UpdateFarmerInput = z.infer<typeof updateFarmerSchema>;
