import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load server/.env first (resolved relative to this file), then root .env fallback
const serverEnvPath = path.resolve(__dirname, '../../.env');
const rootEnvPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: serverEnvPath });
dotenv.config({ path: rootEnvPath });

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'production', 'test']).default('development')
  ),
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).default(5000)
  ),
  CLIENT_ORIGIN: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .default(
        'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,https://ais-dev-*.*.run.app,https://ais-pre-*.*.run.app'
      )
  ),
  DEMO_MODE: z.preprocess(
    emptyToUndefined,
    z.enum(['auto', 'true', 'false']).default('auto')
  ),
  MONGODB_URI: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('gemini-2.5-flash')
  ),
  BHASHINI_USER_ID: z.string().optional().default(''),
  BHASHINI_ULCA_API_KEY: z.string().optional().default(''),
  BHASHINI_API_KEY: z.string().optional().default(''),
  BHASHINI_INFERENCE_API_KEY: z.string().optional().default(''),
  BHASHINI_PIPELINE_ID: z.string().optional().default(''),
  BHASHINI_PIPELINE_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .url()
      .default('https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline')
  ),
  DATA_GOV_IN_API_KEY: z.string().optional().default(''),
  DATA_GOV_API_KEY: z.string().optional().default(''),
  DATA_GOV_IN_RESOURCE_ID: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('9ef84268-d588-465a-a308-a864a43d0070')
  ),
  OPEN_METEO_BASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default('https://api.open-meteo.com/v1')
  ),
  RATE_LIMIT_WINDOW_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(15 * 60 * 1000)
  ),
  RATE_LIMIT_MAX_REQUESTS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(100)
  ),
  MAX_UPLOAD_SIZE_MB: z.preprocess(
    emptyToUndefined,
    z.coerce.number().positive().max(25).default(5)
  ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Failed to validate server environment variables.');
}

export const env = parsed.data;

export const resolvedBhashiniUlcaKey =
  env.BHASHINI_ULCA_API_KEY.trim() || env.BHASHINI_API_KEY.trim();

export const resolvedDataGovApiKey =
  env.DATA_GOV_IN_API_KEY.trim() || env.DATA_GOV_API_KEY.trim();

export const integrationFlags = {
  hasMongoUri: Boolean(env.MONGODB_URI.trim()),
  hasGeminiKey: Boolean(env.GEMINI_API_KEY.trim()),
  hasBhashiniConfig: Boolean(env.BHASHINI_USER_ID.trim() && resolvedBhashiniUlcaKey),
  hasDataGovKey: Boolean(resolvedDataGovApiKey),
  hasWeatherBaseUrl: Boolean(env.OPEN_METEO_BASE_URL.trim()),
};
