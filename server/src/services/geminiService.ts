import type { GoogleGenAI } from '@google/genai' with { 'resolution-mode': 'import' };
import { z } from 'zod';
import { env, integrationFlags } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import type {
  ConversationMessageDTO,
  FarmerProfileDTO,
  LanguageCode,
  VoiceKrishiStructuredReply,
} from '../types';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  en: 'English',
};

const structuredReplySchema = z.object({
  language: z.enum(['te', 'hi', 'ta', 'kn', 'en']),
  answer: z.string().min(1),
  recommendations: z.array(z.string()),
  warnings: z.array(z.string()),
  sources: z.array(z.string()),
});

export interface FarmerContextInput {
  displayName?: string;
  village?: string;
  district?: string;
  state?: string;
  landAreaAcres?: number;
  crop?: string;
  cropStage?: string;
  soilType?: string;
  irrigationMethod?: string;
}

export interface AskAgricultureParams {
  question: string;
  language: LanguageCode;
  farmerProfile?: FarmerProfileDTO | null;
  farmerContext?: FarmerContextInput;
  weatherContext?: string;
  recentHistory?: ConversationMessageDTO[];
}

type GeminiClient = {
  ai: GoogleGenAI;
  Type: typeof import('@google/genai', {
    with: { 'resolution-mode': 'import' },
  }).Type;
};

let cachedClient: Promise<GeminiClient> | null = null;

function getGeminiClient(): Promise<GeminiClient> {
  if (env.DEMO_MODE === 'true') {
    throw new AppError(
      'Gemini AI is disabled because DEMO_MODE is explicitly set to true.',
      503,
      'GEMINI_UNAVAILABLE'
    );
  }
  if (!integrationFlags.hasGeminiKey) {
    throw new AppError(
      'GEMINI_API_KEY is not configured on the server.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }
  if (!cachedClient) {
    cachedClient = import('@google/genai').then(({ GoogleGenAI, Type }) => ({
      ai: new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }),
      Type,
    }));
  }
  return cachedClient;
}

export function isGeminiLiveEnabled(): boolean {
  return env.DEMO_MODE !== 'true' && integrationFlags.hasGeminiKey;
}

function buildSystemInstruction(language: LanguageCode): string {
  return [
    'You are VoiceKrishi, the agricultural assistant of RythuVani AI for small and marginal Indian farmers.',
    `Always respond in ${LANGUAGE_LABELS[language]} (language code "${language}") for "answer", "recommendations", "warnings", and "sources".`,
    'CRITICAL SAFETY & HONESTY RULES:',
    '1. Understand the farmer question and tailor practical, step-by-step guidance using the provided farmer profile (crop, stage, soil, irrigation method, location) and any weather/crop context.',
    '2. Explain practical water conservation practices whenever irrigation, rainfall, drought, or crop water needs are relevant.',
    '3. Clearly communicate uncertainty whenever details (such as exact field symptoms, soil tests, or local conditions) are missing.',
    '4. NEVER fabricate live external data: do not invent current mandi prices, live weather measurements, or guaranteed government scheme eligibility.',
    '5. NEVER prescribe specific chemical pesticide, fungicide, or herbicide dosages or brand/concentration sprays. Direct the farmer to their local Krishi Vigyan Kendra (KVK) or licensed agriculture extension officer for chemical prescriptions.',
    '6. Keep language clear, respectful, and easy to understand for low-literacy mobile users.',
    '7. In "sources", list only genuine references used (e.g., "Farmer Profile Context", "General IPM & Agronomy Principles", "Local KVK Advisory Recommendation") and never invent URLs or API feeds.',
  ].join('\n');
}

function formatPromptContext(params: AskAgricultureParams): string {
  const profile = params.farmerProfile;
  const ctx = params.farmerContext;

  const lines: string[] = [];
  const displayName = profile?.displayName ?? ctx?.displayName;
  const village = profile?.village ?? ctx?.village;
  const district = profile?.district ?? ctx?.district;
  const state = profile?.state ?? ctx?.state;
  const crop = profile?.crop ?? ctx?.crop;
  const cropStage = profile?.cropStage ?? ctx?.cropStage;
  const soilType = profile?.soilType ?? ctx?.soilType;
  const irrigationMethod = profile?.irrigationMethod ?? ctx?.irrigationMethod;
  const landArea = profile?.landAreaAcres ?? ctx?.landAreaAcres;

  if (displayName || village || district || state || crop || soilType || irrigationMethod) {
    lines.push('FARMER CONTEXT:');
    if (displayName) lines.push(`- Farmer: ${displayName}`);
    if (village || district || state) {
      lines.push(`- Location: ${[village, district, state].filter(Boolean).join(', ')}`);
    }
    if (landArea !== undefined) lines.push(`- Land Area: ${landArea} acres`);
    if (crop) lines.push(`- Crop: ${crop}${cropStage ? ` (Stage: ${cropStage})` : ''}`);
    if (soilType) lines.push(`- Soil Type: ${soilType}`);
    if (irrigationMethod) lines.push(`- Irrigation Method: ${irrigationMethod}`);
  } else {
    lines.push('FARMER CONTEXT: Not provided. Ask clarifying questions or give general guidance.');
  }

  if (params.weatherContext) {
    lines.push(`WEATHER CONTEXT: ${params.weatherContext}`);
  }

  if (params.recentHistory && params.recentHistory.length > 0) {
    lines.push('RECENT CONVERSATION:');
    for (const msg of params.recentHistory.slice(-6)) {
      lines.push(`- ${msg.role}: ${msg.content}`);
    }
  }

  lines.push(`FARMER QUESTION (${params.language}): ${params.question}`);
  return lines.join('\n');
}

export async function askAgricultureAssistant(
  params: AskAgricultureParams
): Promise<VoiceKrishiStructuredReply> {
  if (!isGeminiLiveEnabled()) {
    throw new AppError(
      'Gemini AI is unavailable because GEMINI_API_KEY is missing or DEMO_MODE is forced.',
      503,
      'GEMINI_UNAVAILABLE'
    );
  }

  const { ai, Type } = await getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: formatPromptContext(params),
      config: {
        systemInstruction: buildSystemInstruction(params.language),
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            language: {
              type: Type.STRING,
              description: 'ISO language code matching requested language: te, hi, ta, kn, or en.',
            },
            answer: {
              type: Type.STRING,
              description: 'Clear, helpful agricultural answer in the selected language.',
            },
            recommendations: {
              type: Type.ARRAY,
              description: 'Actionable practical steps including water conservation where relevant.',
              items: { type: Type.STRING },
            },
            warnings: {
              type: Type.ARRAY,
              description: 'Safety warnings, uncertainty notes, and KVK referral for chemicals.',
              items: { type: Type.STRING },
            },
            sources: {
              type: Type.ARRAY,
              description: 'Honest list of context or general agronomy sources used.',
              items: { type: Type.STRING },
            },
          },
          required: ['language', 'answer', 'recommendations', 'warnings', 'sources'],
        },
      },
    });

    if (!response.text) {
      throw new AppError('Gemini returned an empty response.', 502, 'GEMINI_EMPTY_RESPONSE');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(response.text);
    } catch {
      throw new AppError(
        'Gemini returned malformed JSON output.',
        502,
        'GEMINI_INVALID_JSON'
      );
    }

    const validated = structuredReplySchema.safeParse({
      ...(typeof parsedJson === 'object' && parsedJson !== null ? parsedJson : {}),
      language: params.language,
    });

    if (!validated.success) {
      throw new AppError(
        'Gemini response did not match the expected structured format.',
        502,
        'GEMINI_SCHEMA_MISMATCH'
      );
    }

    return validated.data;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : 'Unknown Gemini API error';
    throw new AppError(`Gemini AI request failed: ${message}`, 502, 'GEMINI_UPSTREAM_ERROR');
  }
}

const cropDiagnosisSchema = z.object({
  possibleConditions: z.array(z.string().min(1)).min(1),
  visibleSymptoms: z.array(z.string().min(1)).min(1),
  confidenceLevel: z.enum(['low', 'moderate']),
  uncertaintyNote: z.string().min(1),
  preventiveMeasures: z.array(z.string().min(1)).min(1),
  expertReferral: z.string().min(1),
  safetyDisclaimer: z.string().min(1),
});

export interface AnalyzeCropParams {
  crop: string;
  cropStage?: string;
  symptoms: string[];
  notes?: string;
  language: LanguageCode;
  imageBuffer?: Buffer;
  imageMimeType?: string;
}

export async function analyzeCropWithGemini(params: AnalyzeCropParams) {
  if (!isGeminiLiveEnabled()) {
    throw new AppError(
      'Gemini AI is unavailable because GEMINI_API_KEY is missing or DEMO_MODE is forced.',
      503,
      'GEMINI_UNAVAILABLE'
    );
  }

  const { ai, Type } = await getGeminiClient();

  const systemInstruction = [
    'You are CropDoctor, an agricultural plant health triage assistant in RythuVani AI.',
    `Respond in ${LANGUAGE_LABELS[params.language]} (language code "${params.language}").`,
    'STRICT SAFETY & ACCURACY RULES:',
    '1. NEVER describe your diagnosis as guaranteed or certain. Always frame findings as "possible" conditions requiring local verification.',
    '2. confidenceLevel MUST only be "low" or "moderate" (never claim certainty from a photo or short note).',
    '3. Describe only genuinely visible symptoms from the photo or reported symptoms; if no photo is clear or symptoms are insufficient, state that clearly in uncertaintyNote.',
    '4. NEVER prescribe chemical pesticide, fungicide, or herbicide names with dosages, concentrations, or spray quantities.',
    '5. Recommend safe preventive Integrated Pest Management (IPM) and cultural practices (field sanitation, removing heavily affected leaves, drainage, spacing, monitoring).',
    '6. Always include a clear expertReferral directing the farmer to their local Krishi Vigyan Kendra (KVK) or licensed agricultural extension officer.',
  ].join('\n');

  const promptText = [
    `Crop: ${params.crop}`,
    params.cropStage ? `Growth Stage: ${params.cropStage}` : undefined,
    params.symptoms.length > 0
      ? `Farmer-Reported Symptoms: ${params.symptoms.join(', ')}`
      : 'Farmer-Reported Symptoms: None selected',
    params.notes ? `Additional Notes: ${params.notes}` : undefined,
    params.imageBuffer
      ? 'An image of the crop/leaf is attached. Describe visible symptoms carefully and provide cautious possibilities.'
      : 'No image was provided. Base preliminary triage cautiously on the reported symptoms only and note the limitation.',
  ]
    .filter(Boolean)
    .join('\n');

  const contents = params.imageBuffer && params.imageMimeType
    ? [
        {
          inlineData: {
            mimeType: params.imageMimeType,
            data: params.imageBuffer.toString('base64'),
          },
        },
        promptText,
      ]
    : promptText;

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            possibleConditions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            visibleSymptoms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            confidenceLevel: {
              type: Type.STRING,
              description: 'Must be "low" or "moderate". Never guaranteed.',
            },
            uncertaintyNote: { type: Type.STRING },
            preventiveMeasures: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            expertReferral: { type: Type.STRING },
            safetyDisclaimer: { type: Type.STRING },
          },
          required: [
            'possibleConditions',
            'visibleSymptoms',
            'confidenceLevel',
            'uncertaintyNote',
            'preventiveMeasures',
            'expertReferral',
            'safetyDisclaimer',
          ],
        },
      },
    });

    if (!response.text) {
      throw new AppError('Gemini returned an empty crop analysis response.', 502, 'GEMINI_EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(response.text);
    const validated = cropDiagnosisSchema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError(
        'Gemini crop analysis response did not match the expected structure.',
        502,
        'GEMINI_SCHEMA_MISMATCH'
      );
    }

    return validated.data;
  } catch (error) {
    if (error instanceof AppError) throw error;
    const msg = error instanceof Error ? error.message : 'Unknown Gemini API error';
    throw new AppError(`Gemini CropDoctor analysis failed: ${msg}`, 502, 'GEMINI_UPSTREAM_ERROR');
  }
}

const prosperityIdeaSchema = z.object({
  title: z.string().min(1),
  category: z.enum([
    'Agricultural Waste Utilization',
    'Small-Scale Food Processing',
    'Value-Added Agricultural Product',
    'Local Rural Enterprise',
  ]),
  summary: z.string().min(1),
  requiredResources: z.array(z.string().min(1)).min(1),
  basicPlanningSteps: z.array(z.string().min(1)).min(2),
  supportAndComplianceNotes: z.array(z.string().min(1)).min(1),
  riskNotes: z.array(z.string().min(1)).min(1),
  unitLabel: z.string().min(1),
});

const prosperityIdeasResponseSchema = z.object({
  ideas: z.array(prosperityIdeaSchema).min(1).max(5),
});

export async function generateProsperityIdeasWithGemini(params: {
  resources: string[];
  budgetInr: number;
  location: string;
  interests: string[];
  language: LanguageCode;
}) {
  if (!isGeminiLiveEnabled()) {
    throw new AppError(
      'Gemini AI is unavailable because GEMINI_API_KEY is missing or DEMO_MODE is forced.',
      503,
      'GEMINI_UNAVAILABLE'
    );
  }

  const { ai, Type } = await getGeminiClient();

  const systemInstruction = [
    'You are GramUdyam, the rural micro-enterprise and value-addition advisor of RythuVani AI.',
    `Respond in ${LANGUAGE_LABELS[params.language]} (language code "${params.language}").`,
    'STRICT RULES:',
    '1. Suggest practical rural micro-enterprise, agricultural waste utilization, small-scale food processing, or value-added product ideas suited to Indian smallholders and Farmer Producer Organizations (FPOs).',
    '2. Tailor ideas to the provided agricultural resources, approximate budget, village/district location, and business interests.',
    '3. DO NOT invent profit calculations, guaranteed income figures, or promise employment/success.',
    '4. Always include practical riskNotes (market demand, perishability, working capital, storage) and compliance/training notes (KVK training, FSSAI registration for food, SHG/FPO linkage).',
  ].join('\n');

  const prompt = [
    `Location: ${params.location}`,
    `Approximate Budget: INR ${params.budgetInr}`,
    `Available Agricultural Resources: ${params.resources.join(', ')}`,
    `Business Interests: ${params.interests.join(', ')}`,
    'Generate 3 practical, grounded rural enterprise ideas matching these inputs.',
  ].join('\n');

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.35,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ideas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  requiredResources: { type: Type.ARRAY, items: { type: Type.STRING } },
                  basicPlanningSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  supportAndComplianceNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                  riskNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                  unitLabel: { type: Type.STRING },
                },
                required: [
                  'title',
                  'category',
                  'summary',
                  'requiredResources',
                  'basicPlanningSteps',
                  'supportAndComplianceNotes',
                  'riskNotes',
                  'unitLabel',
                ],
              },
            },
          },
          required: ['ideas'],
        },
      },
    });

    if (!response.text) {
      throw new AppError('Gemini returned an empty GramUdyam response.', 502, 'GEMINI_EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(response.text);
    const validated = prosperityIdeasResponseSchema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError(
        'Gemini GramUdyam response did not match the expected structure.',
        502,
        'GEMINI_SCHEMA_MISMATCH'
      );
    }

    return validated.data.ideas;
  } catch (error) {
    if (error instanceof AppError) throw error;
    const msg = error instanceof Error ? error.message : 'Unknown Gemini API error';
    throw new AppError(`Gemini GramUdyam failed: ${msg}`, 502, 'GEMINI_UPSTREAM_ERROR');
  }
}
