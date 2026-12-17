import { env, integrationFlags, resolvedBhashiniUlcaKey } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import type {
  BhashiniCapabilitiesReport,
  BhashiniTaskCapability,
  BhashiniTaskType,
  LanguageCode,
} from '../types';
import type { SupportedAudioFormat } from '../utils/audioFormat';

const SUPPORTED_LANGUAGES: LanguageCode[] = ['te', 'hi', 'ta', 'kn', 'en'];
const DEFAULT_PIPELINE_ID = '64392f96daac500b55c543cd';
const CAPABILITY_CACHE_TTL_MS = 10 * 60 * 1000;

interface UlcaPipelineConfigResponse {
  pipelineResponseConfig?: Array<{
    taskType?: string;
    config?: Array<{
      serviceId?: string;
      language?: {
        sourceLanguage?: string;
        targetLanguage?: string;
      };
    }>;
  }>;
  languages?: Array<{
    sourceLanguage?: string;
    targetLanguageList?: string[];
  }>;
  pipelineInferenceAPIEndPoint?: {
    callbackUrl?: string;
    inferenceApiKey?: {
      name?: string;
      value?: string;
    };
  };
}

interface UlcaPipelineSearchItem {
  pipelineId?: string;
  taskTypes?: string[];
  languages?: Array<{
    sourceLanguage?: string;
    targetLanguageList?: string[];
  }>;
}

interface ConfiguredTaskEndpoint {
  pipelineId: string;
  serviceId: string;
  callbackUrl: string;
  authHeaderName: string;
  authHeaderValue: string;
  supportedLanguages: LanguageCode[];
}

interface CachedCapabilities {
  report: BhashiniCapabilitiesReport;
  expiresAt: number;
}

let cachedCapabilities: CachedCapabilities | null = null;

function isBhashiniCredentialConfigured(): boolean {
  return env.DEMO_MODE !== 'true' && integrationFlags.hasBhashiniConfig;
}

function getUlcaHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    userID: env.BHASHINI_USER_ID.trim(),
    ulcaApiKey: resolvedBhashiniUlcaKey,
  };
}

function buildFallbackTask(taskType: BhashiniTaskType, note: string): BhashiniTaskCapability {
  return {
    taskType,
    available: false,
    supportedLanguages: [],
    note,
  };
}

async function fetchJsonWithTimeout<T>(url: string, init: RequestInit, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      throw new AppError(
        `BHASHINI API returned HTTP ${response.status}.`,
        502,
        'BHASHINI_UPSTREAM_ERROR'
      );
    }
    return payload as T;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError('BHASHINI API request timed out.', 504, 'BHASHINI_TIMEOUT');
    }
    const msg = error instanceof Error ? error.message : 'Network error';
    throw new AppError(`BHASHINI API request failed: ${msg}`, 502, 'BHASHINI_NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function extractLanguagesFromConfig(
  config: UlcaPipelineConfigResponse,
  taskType: BhashiniTaskType
): LanguageCode[] {
  const found = new Set<LanguageCode>();

  const taskEntry = config.pipelineResponseConfig?.find((entry) => entry.taskType === taskType);
  for (const cfg of taskEntry?.config ?? []) {
    const src = cfg.language?.sourceLanguage as LanguageCode | undefined;
    const tgt = cfg.language?.targetLanguage as LanguageCode | undefined;
    if (src && SUPPORTED_LANGUAGES.includes(src)) {
      found.add(src);
    }
    if (taskType === 'translation' && tgt && SUPPORTED_LANGUAGES.includes(tgt)) {
      found.add(tgt);
    }
  }

  if (found.size === 0 && Array.isArray(config.languages)) {
    for (const lang of config.languages) {
      const src = lang.sourceLanguage as LanguageCode | undefined;
      if (src && SUPPORTED_LANGUAGES.includes(src)) {
        found.add(src);
      }
      if (taskType === 'translation') {
        for (const tgt of lang.targetLanguageList ?? []) {
          if (SUPPORTED_LANGUAGES.includes(tgt as LanguageCode)) {
            found.add(tgt as LanguageCode);
          }
        }
      }
    }
  }

  return Array.from(found);
}

export class BhashiniAdapter {
  /**
   * Step 1: Pipeline Search — discovers pipeline IDs supporting the requested task.
   */
  async searchPipelines(taskType: BhashiniTaskType): Promise<string[]> {
    if (!isBhashiniCredentialConfigured()) {
      return [];
    }

    const searchUrl = env.BHASHINI_PIPELINE_URL.trim();
    const payload = await fetchJsonWithTimeout<unknown>(searchUrl, {
      method: 'POST',
      headers: getUlcaHeaders(),
      body: JSON.stringify({
        pipelineTasks: [{ taskType }],
      }),
    });

    if (Array.isArray(payload)) {
      return (payload as UlcaPipelineSearchItem[])
        .map((item) => item.pipelineId)
        .filter((id): id is string => Boolean(id));
    }

    const single = payload as { pipelineId?: string; data?: UlcaPipelineSearchItem[] };
    if (Array.isArray(single?.data)) {
      return single.data
        .map((item) => item.pipelineId)
        .filter((id): id is string => Boolean(id));
    }

    return single?.pipelineId ? [single.pipelineId] : [];
  }

  /**
   * Step 2: Pipeline Config — negotiates serviceId, callbackUrl, inference key, and actual supported languages.
   */
  async getPipelineConfig(
    taskType: BhashiniTaskType,
    sourceLanguage: LanguageCode,
    targetLanguage?: LanguageCode
  ): Promise<ConfiguredTaskEndpoint> {
    if (!isBhashiniCredentialConfigured()) {
      throw new AppError(
        'BHASHINI credentials are not configured. Using browser speech and text fallback.',
        503,
        'BHASHINI_NOT_CONFIGURED'
      );
    }

    let pipelineId = env.BHASHINI_PIPELINE_ID.trim();
    if (!pipelineId) {
      try {
        const discovered = await this.searchPipelines(taskType);
        pipelineId = discovered[0] ?? DEFAULT_PIPELINE_ID;
      } catch {
        pipelineId = DEFAULT_PIPELINE_ID;
      }
    }

    const configBody = {
      pipelineTasks: [
        {
          taskType,
          config: {
            language:
              taskType === 'translation'
                ? { sourceLanguage, targetLanguage: targetLanguage ?? 'en' }
                : { sourceLanguage },
          },
        },
      ],
      pipelineRequestConfig: {
        pipelineId,
      },
    };

    const configResponse = await fetchJsonWithTimeout<UlcaPipelineConfigResponse>(
      env.BHASHINI_PIPELINE_URL.trim(),
      {
        method: 'POST',
        headers: getUlcaHeaders(),
        body: JSON.stringify(configBody),
      }
    );

    const taskBlock = configResponse.pipelineResponseConfig?.find(
      (entry) => entry.taskType === taskType
    );
    const matchingConfig = taskBlock?.config?.find((item) => {
      if (taskType === 'translation') {
        return (
          item.language?.sourceLanguage === sourceLanguage &&
          item.language?.targetLanguage === (targetLanguage ?? 'en')
        );
      }
      return item.language?.sourceLanguage === sourceLanguage;
    });

    const serviceId = matchingConfig?.serviceId;
    if (!serviceId) {
      throw new AppError(
        `BHASHINI pipeline ${pipelineId} does not support ${taskType} for language "${sourceLanguage}".`,
        422,
        'BHASHINI_LANGUAGE_UNSUPPORTED'
      );
    }

    const callbackUrl =
      configResponse.pipelineInferenceAPIEndPoint?.callbackUrl ||
      'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';
    const authHeaderName =
      configResponse.pipelineInferenceAPIEndPoint?.inferenceApiKey?.name || 'Authorization';
    const authHeaderValue =
      env.BHASHINI_INFERENCE_API_KEY.trim() ||
      configResponse.pipelineInferenceAPIEndPoint?.inferenceApiKey?.value ||
      '';

    if (!authHeaderValue) {
      throw new AppError(
        'BHASHINI inference authorization key was not provided by Pipeline Config or BHASHINI_INFERENCE_API_KEY.',
        503,
        'BHASHINI_INFERENCE_KEY_MISSING'
      );
    }

    return {
      pipelineId,
      serviceId,
      callbackUrl,
      authHeaderName,
      authHeaderValue,
      supportedLanguages: extractLanguagesFromConfig(configResponse, taskType),
    };
  }

  /**
   * Verifies actual language and task availability for te, hi, ta, kn, en without guessing.
   */
  async getCapabilities(forceRefresh = false): Promise<BhashiniCapabilitiesReport> {
    if (!isBhashiniCredentialConfigured()) {
      const reason =
        env.DEMO_MODE === 'true'
          ? 'DEMO_MODE is enabled. BHASHINI is inactive; using browser speech and text fallback.'
          : 'BHASHINI_USER_ID and BHASHINI_ULCA_API_KEY are not configured. Text chat and browser speech fallback remain available.';

      return {
        configured: false,
        connected: false,
        mode: 'demo',
        fallbackMode: 'browser-speech-and-text',
        checkedAt: new Date().toISOString(),
        message: reason,
        tasks: {
          asr: buildFallbackTask('asr', 'BHASHINI ASR not configured; browser mic fallback active.'),
          translation: buildFallbackTask(
            'translation',
            'BHASHINI NMT not configured; Gemini responds directly in selected language.'
          ),
          tts: buildFallbackTask('tts', 'BHASHINI TTS not configured; browser speechSynthesis fallback active.'),
        },
      };
    }

    if (!forceRefresh && cachedCapabilities && cachedCapabilities.expiresAt > Date.now()) {
      return cachedCapabilities.report;
    }

    const tasks: Record<BhashiniTaskType, BhashiniTaskCapability> = {
      asr: buildFallbackTask('asr', 'Not verified'),
      translation: buildFallbackTask('translation', 'Not verified'),
      tts: buildFallbackTask('tts', 'Not verified'),
    };

    let anyConnected = false;

    for (const taskType of ['asr', 'translation', 'tts'] as BhashiniTaskType[]) {
      const verifiedLangs: LanguageCode[] = [];
      let resolvedPipelineId: string | undefined;

      for (const lang of SUPPORTED_LANGUAGES) {
        try {
          const cfg = await this.getPipelineConfig(
            taskType,
            lang,
            taskType === 'translation' ? 'en' : undefined
          );
          resolvedPipelineId = cfg.pipelineId;
          verifiedLangs.push(lang);
          anyConnected = true;
        } catch {
          // Do not assume unsupported languages work
        }
      }

      tasks[taskType] = {
        taskType,
        available: verifiedLangs.length > 0,
        supportedLanguages: verifiedLangs,
        ...(resolvedPipelineId ? { pipelineId: resolvedPipelineId } : {}),
        note:
          verifiedLangs.length > 0
            ? `Verified on BHASHINI pipeline (${verifiedLangs.join(', ')}).`
            : `No approved BHASHINI ${taskType.toUpperCase()} pipeline returned for configured credentials.`,
      };
    }

    const report: BhashiniCapabilitiesReport = {
      configured: true,
      connected: anyConnected,
      mode: anyConnected ? 'live' : 'demo',
      fallbackMode: 'browser-speech-and-text',
      checkedAt: new Date().toISOString(),
      message: anyConnected
        ? 'BHASHINI ULCA pipeline capabilities verified.'
        : 'BHASHINI credentials are present, but pipeline verification failed. Using browser speech and text fallback.',
      tasks,
    };

    cachedCapabilities = {
      report,
      expiresAt: Date.now() + CAPABILITY_CACHE_TTL_MS,
    };

    return report;
  }

  /**
   * Step 3: Pipeline Compute — ASR (Speech-to-Text)
   */
  async transcribeAudio(params: {
    audioBase64: string;
    sourceLanguage: LanguageCode;
    audioFormat?: SupportedAudioFormat;
    samplingRate?: number;
  }): Promise<{ transcript: string; pipelineId: string; serviceId: string }> {
    const config = await this.getPipelineConfig('asr', params.sourceLanguage);

    const computeResponse = await fetchJsonWithTimeout<{
      pipelineResponse?: Array<{
        taskType?: string;
        output?: Array<{ source?: string }>;
      }>;
    }>(config.callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [config.authHeaderName]: config.authHeaderValue,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: 'asr',
            config: {
              serviceId: config.serviceId,
              language: { sourceLanguage: params.sourceLanguage },
              audioFormat: params.audioFormat ?? 'wav',
              samplingRate: params.samplingRate ?? 16000,
            },
          },
        ],
        inputData: {
          audio: [{ audioContent: params.audioBase64 }],
        },
      }),
    });

    const transcript =
      computeResponse.pipelineResponse
        ?.find((item) => item.taskType === 'asr')
        ?.output?.[0]?.source?.trim() ?? '';

    if (!transcript) {
      throw new AppError('BHASHINI ASR returned an empty transcript.', 502, 'BHASHINI_EMPTY_ASR');
    }

    return {
      transcript,
      pipelineId: config.pipelineId,
      serviceId: config.serviceId,
    };
  }

  /**
   * Step 3: Pipeline Compute — NMT (Translation)
   */
  async translateText(params: {
    text: string;
    sourceLanguage: LanguageCode;
    targetLanguage: LanguageCode;
  }): Promise<{ translatedText: string; pipelineId: string; serviceId: string }> {
    if (params.sourceLanguage === params.targetLanguage) {
      return {
        translatedText: params.text,
        pipelineId: 'passthrough',
        serviceId: 'same-language',
      };
    }

    const config = await this.getPipelineConfig(
      'translation',
      params.sourceLanguage,
      params.targetLanguage
    );

    const computeResponse = await fetchJsonWithTimeout<{
      pipelineResponse?: Array<{
        taskType?: string;
        output?: Array<{ target?: string }>;
      }>;
    }>(config.callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [config.authHeaderName]: config.authHeaderValue,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: 'translation',
            config: {
              serviceId: config.serviceId,
              language: {
                sourceLanguage: params.sourceLanguage,
                targetLanguage: params.targetLanguage,
              },
            },
          },
        ],
        inputData: {
          input: [{ source: params.text }],
        },
      }),
    });

    const translatedText =
      computeResponse.pipelineResponse
        ?.find((item) => item.taskType === 'translation')
        ?.output?.[0]?.target?.trim() ?? '';

    if (!translatedText) {
      throw new AppError(
        'BHASHINI translation returned an empty result.',
        502,
        'BHASHINI_EMPTY_TRANSLATION'
      );
    }

    return {
      translatedText,
      pipelineId: config.pipelineId,
      serviceId: config.serviceId,
    };
  }

  /**
   * Step 3: Pipeline Compute — TTS (Text-to-Speech)
   */
  async synthesizeSpeech(params: {
    text: string;
    language: LanguageCode;
    gender?: 'female' | 'male';
  }): Promise<{
    audioBase64: string;
    mimeType: string;
    pipelineId: string;
    serviceId: string;
  }> {
    const config = await this.getPipelineConfig('tts', params.language);

    const computeResponse = await fetchJsonWithTimeout<{
      pipelineResponse?: Array<{
        taskType?: string;
        audio?: Array<{ audioContent?: string }>;
      }>;
    }>(config.callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [config.authHeaderName]: config.authHeaderValue,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: 'tts',
            config: {
              serviceId: config.serviceId,
              language: { sourceLanguage: params.language },
              gender: params.gender ?? 'female',
            },
          },
        ],
        inputData: {
          input: [{ source: params.text }],
        },
      }),
    });

    const audioBase64 =
      computeResponse.pipelineResponse
        ?.find((item) => item.taskType === 'tts')
        ?.audio?.[0]?.audioContent?.trim() ?? '';

    if (!audioBase64) {
      throw new AppError('BHASHINI TTS returned empty audio.', 502, 'BHASHINI_EMPTY_TTS');
    }

    return {
      audioBase64,
      mimeType: 'audio/wav',
      pipelineId: config.pipelineId,
      serviceId: config.serviceId,
    };
  }
}

export const bhashiniAdapter = new BhashiniAdapter();
