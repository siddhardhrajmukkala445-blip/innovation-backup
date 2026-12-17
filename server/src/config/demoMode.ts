import { env, integrationFlags } from './env';
import type { DemoModeSummary, ServiceCapability } from '../types';

export function getCapabilities(dbConnected: boolean) {
  const forcedDemo = env.DEMO_MODE === 'true';

  const gemini: ServiceCapability = {
    configured: !forcedDemo && integrationFlags.hasGeminiKey,
    mode: !forcedDemo && integrationFlags.hasGeminiKey ? 'live' : 'demo',
    provider: 'Google Gemini (@google/genai)',
  };

  const bhashini: ServiceCapability = {
    configured: !forcedDemo && integrationFlags.hasBhashiniConfig,
    mode: !forcedDemo && integrationFlags.hasBhashiniConfig ? 'live' : 'demo',
    provider: 'BHASHINI (ASR / NMT / TTS)',
  };

  const weather: ServiceCapability = {
    configured: !forcedDemo && integrationFlags.hasWeatherBaseUrl,
    mode: !forcedDemo && integrationFlags.hasWeatherBaseUrl ? 'live' : 'demo',
    provider: 'Open-Meteo / IMD',
  };

  const market: ServiceCapability = {
    configured: !forcedDemo && integrationFlags.hasDataGovKey,
    mode: !forcedDemo && integrationFlags.hasDataGovKey ? 'live' : 'demo',
    provider: 'data.gov.in / AGMARKNET',
  };

  const anyMissingExternal =
    !dbConnected || !gemini.configured || !bhashini.configured || !market.configured;

  const strategy: DemoModeSummary['strategy'] =
    env.DEMO_MODE === 'true' ? 'forced' : env.DEMO_MODE === 'false' ? 'disabled' : 'auto';

  const enabled =
    strategy === 'forced' ? true : strategy === 'disabled' ? false : anyMissingExternal;

  let reason = 'All core integrations are configured and active.';
  if (strategy === 'forced') {
    reason = 'DEMO_MODE is explicitly set to true.';
  } else if (enabled) {
    const missing: string[] = [];
    if (!dbConnected) missing.push('MongoDB');
    if (!gemini.configured) missing.push('Gemini API');
    if (!bhashini.configured) missing.push('BHASHINI');
    if (!market.configured) missing.push('data.gov.in');
    reason = `Running with Demo Mode fallback for unconfigured/unavailable services: ${missing.join(', ')}.`;
  }

  const demoMode: DemoModeSummary = {
    enabled,
    strategy,
    reason,
    label: enabled ? 'DEMO MODE (Sample / Fallback Active)' : 'LIVE MODE',
  };

  return { demoMode, capabilities: { gemini, bhashini, weather, market } };
}

export function logStartupEnvironmentWarnings(dbConnected: boolean): void {
  const { demoMode, capabilities } = getCapabilities(dbConnected);

  if (!integrationFlags.hasMongoUri) {
    console.warn(
      '[Env Warning] MONGODB_URI is not set — using Demo In-Memory Persistence Adapter (records are non-persistent).'
    );
  }
  if (!capabilities.gemini.configured) {
    console.warn(
      '[Env Warning] GEMINI_API_KEY is not set (or DEMO_MODE=true) — VoiceKrishi, CropDoctor, and GramUdyam AI run in clearly labelled DEMO MODE.'
    );
  }
  if (!capabilities.bhashini.configured) {
    console.warn(
      '[Env Warning] BHASHINI_USER_ID / BHASHINI_ULCA_API_KEY are not set — VoiceKrishi uses browser speech and text fallback.'
    );
  }
  if (!capabilities.market.configured) {
    console.warn(
      '[Env Warning] DATA_GOV_IN_API_KEY is not set — MarketMitra serves clearly labelled [DEMO DATA] sample mandi prices.'
    );
  }
  if (demoMode.enabled) {
    console.info(`[Demo Mode] ${demoMode.label}: ${demoMode.reason}`);
  }
}
