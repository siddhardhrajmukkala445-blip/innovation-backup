import { z } from 'zod';
import { languageCodeSchema } from './farmerValidators';

const emptyStringToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const MEANINGFUL_TEXT_REGEX = /\p{L}/u;
const UNSAFE_MARKUP_REGEX = /[<>{}[\]$;]/;

export const cropAnalyzeBodySchema = z
  .object({
    farmerId: z.preprocess(
      emptyStringToUndefined,
      z.string().trim().min(1).max(100).optional()
    ),
    crop: z
      .string()
      .trim()
      .min(2, 'Crop name must be at least 2 characters.')
      .max(100, 'Crop name must be 100 characters or fewer.')
      .refine((val) => MEANINGFUL_TEXT_REGEX.test(val) && !UNSAFE_MARKUP_REGEX.test(val), {
        message: 'Please enter a valid crop name (for example, Paddy, Cotton, Groundnut).',
      }),
    cropStage: z.preprocess(
      emptyStringToUndefined,
      z
        .string()
        .trim()
        .min(2, 'Crop growth stage must be at least 2 characters when provided.')
        .max(80, 'Crop growth stage must be 80 characters or fewer.')
        .refine((val) => MEANINGFUL_TEXT_REGEX.test(val) && !UNSAFE_MARKUP_REGEX.test(val), {
          message: 'Please enter a valid crop growth stage (for example, Vegetative, Flowering).',
        })
        .optional()
    ),
    symptoms: z
      .union([
        z.array(z.string().trim().max(120)),
        z.string().trim().max(1000),
      ])
      .optional(),
    notes: z.preprocess(
      emptyStringToUndefined,
      z.string().trim().max(2000).optional()
    ),
    language: languageCodeSchema.default('en'),
  })
  .strict();

export const cropReportsFarmerIdParamSchema = z
  .object({
    farmerId: z.string().trim().min(1, 'Farmer ID is required.').max(100),
  })
  .strict();

export const cropReportsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const marketPricesQuerySchema = z
  .object({
    commodity: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    state: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    district: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    demo: z.enum(['true', 'false']).optional(),
  })
  .strict();

export const marketHistoryQuerySchema = z
  .object({
    commodity: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    state: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    district: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    fromDate: z.preprocess(emptyStringToUndefined, isoDateStringSchema.optional()),
    toDate: z.preprocess(emptyStringToUndefined, isoDateStringSchema.optional()),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .strict();

export const schemesListQuerySchema = z
  .object({
    q: z.preprocess(emptyStringToUndefined, z.string().trim().max(120).optional()),
    category: z.preprocess(emptyStringToUndefined, z.string().trim().max(80).optional()),
    state: z.preprocess(emptyStringToUndefined, z.string().trim().max(100).optional()),
    level: z.preprocess(emptyStringToUndefined, z.enum(['central', 'state']).optional()),
  })
  .strict();

export const schemeIdParamSchema = z
  .object({
    id: z.string().trim().min(1, 'Scheme ID is required.').max(80),
  })
  .strict();

export type CropAnalyzeBody = z.infer<typeof cropAnalyzeBodySchema>;
export type CropReportsFarmerIdParam = z.infer<typeof cropReportsFarmerIdParamSchema>;
export type CropReportsQuery = z.infer<typeof cropReportsQuerySchema>;
export type MarketPricesQuery = z.infer<typeof marketPricesQuerySchema>;
export type MarketHistoryQuery = z.infer<typeof marketHistoryQuerySchema>;
export type SchemesListQuery = z.infer<typeof schemesListQuerySchema>;

export const prosperityIdeasSchema = z
  .object({
    farmerId: z.string().trim().min(1).max(100).optional(),
    resources: z
      .array(z.string().trim().min(1).max(120))
      .min(1, 'Select at least one available agricultural resource.')
      .max(10),
    budgetInr: z.coerce.number().min(1000, 'Budget must be at least ₹1,000.').max(10000000),
    location: z.string().trim().min(2, 'Village or district is required.').max(140),
    locationSource: z.enum(['farmer_profile', 'custom_input']).optional(),
    interests: z
      .array(z.string().trim().min(1).max(120))
      .min(1, 'Select at least one business interest.')
      .max(8),
    language: languageCodeSchema.default('en'),
  })
  .strict();

export const prosperityEstimateSchema = z
  .object({
    farmerId: z.string().trim().min(1).max(100).optional(),
    language: languageCodeSchema.default('en'),
    saveToHistory: z.boolean().default(false),
    locationUsed: z.string().trim().min(2).max(140).optional(),
    ideaTitle: z.string().trim().min(1, 'Business idea title is required.').max(160),
    setupEquipmentCostInr: z.coerce.number().min(0).max(50000000),
    workingCapitalBufferInr: z.coerce.number().min(0).max(50000000).default(0),
    monthlyRawMaterialCostInr: z.coerce.number().min(0).max(50000000),
    monthlyLaborAndUtilityCostInr: z.coerce.number().min(0).max(50000000),
    monthlyPackagingAndTransportInr: z.coerce.number().min(0).max(50000000).default(0),
    estimatedMonthlyUnits: z.coerce
      .number()
      .positive('Monthly sales units must be greater than 0.')
      .max(10000000),
    estimatedSellingPricePerUnitInr: z.coerce.number().min(0).max(10000000),
  })
  .strict();

export const prosperitySaveRecommendationSchema = z
  .object({
    farmerId: z.string().trim().min(1, 'Farmer ID is required.').max(100),
    recordType: z.enum(['idea_set', 'business_plan', 'cost_estimate']).default('business_plan'),
    language: languageCodeSchema.default('en'),
    title: z.string().trim().min(1, 'Title is required.').max(200),
    summary: z.string().trim().min(1, 'Summary is required.').max(4000),
    actionItems: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
    locationUsed: z.string().trim().min(2).max(140).optional(),
    budgetInr: z.coerce.number().min(0).max(10000000).optional(),
    estimate: z.any().optional(),
  })
  .strict();

export const prosperityFarmerIdParamSchema = z
  .object({
    farmerId: z.string().trim().min(1, 'Farmer ID is required.').max(100),
  })
  .strict();

export const prosperityRecommendationsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export type ProsperityIdeasInput = z.infer<typeof prosperityIdeasSchema>;
export type ProsperityEstimateInput = z.infer<typeof prosperityEstimateSchema>;
export type ProsperitySaveRecommendationInput = z.infer<typeof prosperitySaveRecommendationSchema>;
export type ProsperityRecommendationsQuery = z.infer<typeof prosperityRecommendationsQuerySchema>;
