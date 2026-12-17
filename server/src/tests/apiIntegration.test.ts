import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { getCapabilities } from '../config/demoMode';
import { env, integrationFlags } from '../config/env';
import { VERIFIED_SCHEMES_CATALOGUE } from '../data/schemesCatalogue';
import { CropReport, FarmerProfile, MarketPrice, Recommendation, Scheme } from '../models';
import { OpenMeteoWeatherProvider } from '../providers/weather/openMeteoProvider';
import { isGeminiLiveEnabled } from '../services/geminiService';
import { calculateProsperityEstimate } from '../services/prosperityEstimator';
import { buildLocationKey, clearWeatherMemoryCache } from '../services/weatherService';
import {
  detectAudioFormatFromBuffer,
  isAllowedAudioMimeType,
  normalizeAudioMimeType,
  resolveUploadedAudioFormat,
} from '../utils/audioFormat';
import { commoditiesMatch, normalizeCommodityName } from '../utils/commodityNormalizer';
import {
  detectImageMimeFromBuffer,
  isAllowedImageUploadCandidate,
  normalizeImageMimeType,
  resolveUploadedImageMimeType,
} from '../utils/imageFormat';
import {
  buildMarketComparison,
  computePriceTrend,
  parseMarketArrivalDate,
  parseMarketPriceNumber,
  validateMinMaxModalPrices,
} from '../utils/marketValidation';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
const prevRateLimitMax = env.RATE_LIMIT_MAX_REQUESTS;

before(async () => {
  env.RATE_LIMIT_MAX_REQUESTS = 1000;
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  env.RATE_LIMIT_MAX_REQUESTS = prevRateLimitMax;
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
});

test('GET /api/health returns Demo Mode status, disconnected DB fallback, and rate-limit headers', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  const json = (await res.json()) as {
    success: boolean;
    meta: { mode: string };
    data: {
      status: string;
      demoMode: { enabled: boolean };
      database: { statusLabel: string };
    };
  };

  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.status, 'ok');
  assert.equal(json.data.demoMode.enabled, true);
  assert.equal(json.data.database.statusLabel, 'demo-fallback');
  assert.ok(res.headers.get('ratelimit-limit'));
});

test('CORS allows explicit dev/preview origins and no-Origin requests, blocks disallowed origins with 403, and unknown routes return 404', async () => {
  const noOriginRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(noOriginRes.status, 200);

  for (const allowedOrigin of [
    'http://localhost:3000',
    'http://localhost:5173',
    'https://ais-dev-example.asia-southeast1.run.app',
    'https://ais-pre-example.asia-southeast1.run.app',
  ]) {
    const allowedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: allowedOrigin },
    });
    assert.equal(allowedRes.status, 200, `Expected 200 for allowed origin ${allowedOrigin}`);
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), allowedOrigin);
  }

  for (const disallowedOrigin of [
    'https://malicious-example.invalid',
    'https://unauthorized-site.asia-southeast1.run.app',
  ]) {
    const corsRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: disallowedOrigin },
    });
    assert.equal(corsRes.status, 403, `Expected 403 for disallowed origin ${disallowedOrigin}`);
  }

  const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
  assert.equal(notFoundRes.status, 404);
});

test('Farmer CRUD and Conversations work in Demo Persistence Adapter with persisted:false', async () => {
  const createRes = await fetch(`${baseUrl}/api/farmers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Test Farmer',
      preferredLanguage: 'kn',
      village: 'Hampi',
      district: 'Ballari',
      state: 'Karnataka',
      landAreaAcres: 2,
      crop: 'Millets',
      soilType: 'Red Soil',
      irrigationMethod: 'Rainfed',
    }),
  });
  const created = (await createRes.json()) as {
    meta: { mode: string; persisted: boolean };
    data: { id: string; preferredLanguage: string };
  };
  assert.equal(createRes.status, 201);
  assert.equal(created.meta.mode, 'demo');
  assert.equal(created.meta.persisted, false);

  const getRes = await fetch(`${baseUrl}/api/farmers/${created.data.id}`);
  assert.equal(getRes.status, 200);

  const putRes = await fetch(`${baseUrl}/api/farmers/${created.data.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cropStage: 'Flowering' }),
  });
  assert.equal(putRes.status, 200);

  const convRes = await fetch(`${baseUrl}/api/conversations/${created.data.id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      module: 'voice-krishi',
      language: 'kn',
      role: 'farmer',
      content: 'When should I check soil moisture?',
    }),
  });
  assert.equal(convRes.status, 201);

  const invalidFarmer = await fetch(`${baseUrl}/api/farmers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: '' }),
  });
  assert.equal(invalidFarmer.status, 400);

  const staleUpdateRes = await fetch(`${baseUrl}/api/farmers/demo-farmer-stale-id`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cropStage: 'Flowering' }),
  });
  const staleUpdateJson = (await staleUpdateRes.json()) as {
    success: boolean;
    error: { code: string };
  };
  assert.equal(staleUpdateRes.status, 404);
  assert.equal(staleUpdateJson.error.code, 'FARMER_NOT_FOUND');
});

test('VoiceKrishi supports all 5 languages, missing/stale farmer & conversation recovery, and honest Demo fallback', async () => {
  for (const lang of ['te', 'hi', 'ta', 'kn', 'en'] as const) {
    const res = await fetch(`${baseUrl}/api/voice-krishi/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: lang,
        message: 'How can I protect my crop from heat stress?',
      }),
    });
    const json = (await res.json()) as {
      meta: { mode: string };
      data: {
        reply: {
          language: string;
          answer: string;
          recommendations: string[];
          warnings: string[];
          sources: string[];
        };
      };
    };
    assert.equal(res.status, 200);
    assert.equal(json.meta.mode, 'demo');
    assert.equal(json.data.reply.language, lang);
    assert.ok(json.data.reply.answer.length > 10);
    assert.ok(json.data.reply.warnings.length > 0);
    assert.ok(json.data.reply.sources.length > 0);
  }

  // Stale farmerId must not echo stale conversationId or claim farmerId exists
  const staleChatRes = await fetch(`${baseUrl}/api/voice-krishi/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: 'demo-farmer-does-not-exist',
      conversationId: 'demo-conv-stale-123',
      language: 'en',
      message: 'Check stale farmer handling',
    }),
  });
  const staleChatJson = (await staleChatRes.json()) as {
    data: { farmerId?: string; conversationId?: string };
  };
  assert.equal(staleChatRes.status, 200);
  assert.equal(staleChatJson.data.farmerId, undefined);
  assert.equal(staleChatJson.data.conversationId, undefined);

  // Valid farmerId with stale conversationId must create a fresh conversation ID
  const validFarmerRes = await fetch(`${baseUrl}/api/farmers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Recovery Farmer',
      preferredLanguage: 'en',
      village: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      landAreaAcres: 3,
      crop: 'Paddy',
      soilType: 'Alluvial',
      irrigationMethod: 'Canal / Borewell',
    }),
  });
  const validFarmer = (await validFarmerRes.json()) as { data: { id: string } };
  assert.equal(validFarmerRes.status, 201);

  const recoveredConvRes = await fetch(`${baseUrl}/api/voice-krishi/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: validFarmer.data.id,
      conversationId: 'demo-conv-stale-999',
      language: 'en',
      message: 'How much moisture does paddy need?',
    }),
  });
  const recoveredConvJson = (await recoveredConvRes.json()) as {
    data: { farmerId?: string; conversationId?: string };
  };
  assert.equal(recoveredConvRes.status, 200);
  assert.equal(recoveredConvJson.data.farmerId, validFarmer.data.id);
  assert.ok(recoveredConvJson.data.conversationId);
  assert.notEqual(recoveredConvJson.data.conversationId, 'demo-conv-stale-999');

  const badChat = await fetch(`${baseUrl}/api/voice-krishi/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: 'en', message: '' }),
  });
  assert.equal(badChat.status, 400);
});

test('BHASHINI reports unconfigured fallback accurately and returns 503 for ASR/TTS/Translate', async () => {
  const capsRes = await fetch(`${baseUrl}/api/voice-krishi/bhashini/capabilities`);
  const capsJson = (await capsRes.json()) as {
    data: { connected: boolean; mode: string; fallbackMode: string };
  };
  assert.equal(capsRes.status, 200);
  assert.equal(capsJson.data.connected, false);
  assert.equal(capsJson.data.mode, 'demo');
  assert.equal(capsJson.data.fallbackMode, 'browser-speech-and-text');

  const ttsRes = await fetch(`${baseUrl}/api/voice-krishi/bhashini/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello', language: 'en' }),
  });
  assert.equal(ttsRes.status, 503);

  const translateRes = await fetch(`${baseUrl}/api/voice-krishi/bhashini/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello', sourceLanguage: 'en', targetLanguage: 'te' }),
  });
  assert.equal(translateRes.status, 503);
});

test('Phase 2B: Audio MIME normalization and container byte detection distinguish WebM, WAV, MP3, OGG, and MP4/M4A cleanly', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('AUDIO/OGG; codecs=opus'), 'audio/ogg');
  assert.equal(normalizeAudioMimeType('audio/mp4;codecs=mp4a.40.2'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
  assert.equal(normalizeAudioMimeType('audio/mp3'), 'audio/mpeg');
  assert.equal(normalizeAudioMimeType('audio/x-m4a'), 'audio/mp4');

  assert.equal(isAllowedAudioMimeType('audio/webm'), true);
  assert.equal(isAllowedAudioMimeType('audio/webm;codecs=opus'), true);
  assert.equal(isAllowedAudioMimeType('audio/wav'), true);
  assert.equal(isAllowedAudioMimeType('audio/mpeg'), true);
  assert.equal(isAllowedAudioMimeType('audio/ogg'), true);
  assert.equal(isAllowedAudioMimeType('audio/mp4'), true);
  assert.equal(isAllowedAudioMimeType('audio/flac'), false);
  assert.equal(isAllowedAudioMimeType('video/mp4'), false);
  assert.equal(isAllowedAudioMimeType('text/plain'), false);

  const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00]);
  const wavBuf = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1');
  const mp3Buf = Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00', 'latin1');
  const oggBuf = Buffer.from('OggS\x00\x02\x00\x00', 'latin1');
  const mp4Buf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  assert.equal(detectAudioFormatFromBuffer(webmBuf), 'webm');
  assert.equal(detectAudioFormatFromBuffer(wavBuf), 'wav');
  assert.equal(detectAudioFormatFromBuffer(mp3Buf), 'mp3');
  assert.equal(detectAudioFormatFromBuffer(oggBuf), 'ogg');
  assert.equal(detectAudioFormatFromBuffer(mp4Buf), 'mp4');

  // Safari MP4 must never be labeled as WebM even if filename/mimetype fell back to webm
  assert.equal(
    resolveUploadedAudioFormat({
      buffer: mp4Buf,
      mimetype: 'audio/mp4',
      originalname: 'voice-input.mp4',
    }),
    'mp4'
  );
  assert.equal(
    resolveUploadedAudioFormat({
      buffer: mp4Buf,
      mimetype: 'audio/webm',
      originalname: 'voice-input.webm',
    }),
    'mp4'
  );
  assert.equal(
    resolveUploadedAudioFormat({
      buffer: webmBuf,
      mimetype: 'audio/webm;codecs=opus',
      originalname: 'voice-input.webm',
    }),
    'webm'
  );

  // Reject non-audio bytes disguised with audio MIME type
  assert.throws(
    () =>
      resolveUploadedAudioFormat({
        buffer: pngBuf,
        mimetype: 'audio/wav',
        originalname: 'fake.wav',
      }),
    (err: unknown) => (err as { code?: string }).code === 'UNSUPPORTED_FILE_TYPE'
  );
});

test('Phase 2B: ASR upload validates MIME types, rejects unsupported/oversized files, forwards exact container to BHASHINI, and respects Demo Mode', async () => {
  const samples = [
    {
      mime: 'audio/webm',
      ext: 'webm',
      expected: 'webm',
      bytes: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]),
    },
    {
      mime: 'audio/webm;codecs=opus',
      ext: 'webm',
      expected: 'webm',
      bytes: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]),
    },
    {
      mime: 'audio/wav',
      ext: 'wav',
      expected: 'wav',
      bytes: Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1'),
    },
    {
      mime: 'audio/mpeg',
      ext: 'mp3',
      expected: 'mp3',
      bytes: Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00', 'latin1'),
    },
    {
      mime: 'audio/ogg',
      ext: 'ogg',
      expected: 'ogg',
      bytes: Buffer.from('OggS\x00\x02\x00\x00', 'latin1'),
    },
    {
      mime: 'audio/mp4',
      ext: 'mp4',
      expected: 'mp4',
      bytes: Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]),
    },
  ];

  // 1. Demo Mode blocks live BHASHINI calls (returns 503) after validating MIME types
  for (const sample of samples) {
    const fd = new FormData();
    fd.append('audio', new Blob([sample.bytes], { type: sample.mime }), `voice.${sample.ext}`);
    fd.append('sourceLanguage', 'en');
    const res = await fetch(`${baseUrl}/api/voice-krishi/bhashini/asr`, { method: 'POST', body: fd });
    const json = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 503, `Expected 503 in Demo Mode for supported MIME ${sample.mime}`);
    assert.equal(json.error.code, 'BHASHINI_NOT_CONFIGURED');
  }

  // 2. Unsupported MIME types return 400 UNSUPPORTED_FILE_TYPE
  for (const badMime of ['audio/flac', 'text/plain', 'video/mp4']) {
    const fd = new FormData();
    fd.append('audio', new Blob([Buffer.from('bad-audio-bytes')], { type: badMime }), 'bad.bin');
    const res = await fetch(`${baseUrl}/api/voice-krishi/bhashini/asr`, { method: 'POST', body: fd });
    const json = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 400, `Expected 400 for unsupported MIME ${badMime}`);
    assert.equal(json.error.code, 'UNSUPPORTED_FILE_TYPE');
  }

  // 3. Oversized audio recording (> MAX_UPLOAD_SIZE_MB) returns 400 UPLOAD_LIMIT_FILE_SIZE
  const oversizedBytes = Buffer.alloc((env.MAX_UPLOAD_SIZE_MB * 1024 * 1024) + 1024, 0x1a);
  const bigFd = new FormData();
  bigFd.append('audio', new Blob([oversizedBytes], { type: 'audio/webm' }), 'too-big.webm');
  const bigRes = await fetch(`${baseUrl}/api/voice-krishi/bhashini/asr`, { method: 'POST', body: bigFd });
  const bigJson = (await bigRes.json()) as { error: { code: string } };
  assert.equal(bigRes.status, 400);
  assert.equal(bigJson.error.code, 'UPLOAD_LIMIT_FILE_SIZE');

  // 4. Live BHASHINI mode forwards exact container format (including Safari audio/mp4)
  const prevDemoMode = env.DEMO_MODE;
  const prevHasBhashini = integrationFlags.hasBhashiniConfig;
  const prevUserId = env.BHASHINI_USER_ID;
  const prevInferenceKey = env.BHASHINI_INFERENCE_API_KEY;
  const originalFetch = globalThis.fetch;
  let outboundBhashiniCalls = 0;
  const observedFormats: string[] = [];

  try {
    env.DEMO_MODE = 'true';
    integrationFlags.hasBhashiniConfig = true;
    env.BHASHINI_USER_ID = 'test-user';
    env.BHASHINI_INFERENCE_API_KEY = 'test-inference-key';

    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('ulcacontrib.org') || url.includes('bhashini.gov.in')) {
        outboundBhashiniCalls += 1;
        if (url.includes('ulcacontrib.org')) {
          return new Response(
            JSON.stringify({
              pipelineResponseConfig: [
                {
                  taskType: 'asr',
                  config: [{ serviceId: 'test-asr-svc', language: { sourceLanguage: 'en' } }],
                },
              ],
              pipelineInferenceAPIEndPoint: {
                callbackUrl: 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline',
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        const sentBody = JSON.parse(String(init?.body ?? '{}')) as {
          pipelineTasks?: Array<{ config?: { audioFormat?: string } }>;
        };
        const sentFormat = sentBody.pipelineTasks?.[0]?.config?.audioFormat ?? 'missing';
        observedFormats.push(sentFormat);
        return new Response(
          JSON.stringify({
            pipelineResponse: [{ taskType: 'asr', output: [{ source: `Transcript (${sentFormat})` }] }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    // With DEMO_MODE='true' even when credentials are present, zero live BHASHINI calls may occur
    const demoGuardFd = new FormData();
    demoGuardFd.append('audio', new Blob([samples[0].bytes], { type: 'audio/webm' }), 'guard.webm');
    const demoGuardRes = await fetch(`${baseUrl}/api/voice-krishi/bhashini/asr`, {
      method: 'POST',
      body: demoGuardFd,
    });
    assert.equal(demoGuardRes.status, 503);
    assert.equal(outboundBhashiniCalls, 0);

    // Enable live BHASHINI verification with mocked provider
    env.DEMO_MODE = 'auto';
    for (const sample of samples) {
      const fd = new FormData();
      fd.append('audio', new Blob([sample.bytes], { type: sample.mime }), `voice.${sample.ext}`);
      fd.append('sourceLanguage', 'en');
      // Deliberately send stale audioFormat='webm' to verify server uses actual uploaded container
      fd.append('audioFormat', 'webm');
      const res = await fetch(`${baseUrl}/api/voice-krishi/bhashini/asr`, {
        method: 'POST',
        body: fd,
      });
      const json = (await res.json()) as { data: { transcript: string } };
      assert.equal(res.status, 200, `Expected 200 for ${sample.mime}`);
      assert.equal(json.data.transcript, `Transcript (${sample.expected})`);
    }
    assert.deepEqual(
      observedFormats,
      samples.map((s) => s.expected)
    );
  } finally {
    globalThis.fetch = originalFetch;
    env.DEMO_MODE = prevDemoMode;
    integrationFlags.hasBhashiniConfig = prevHasBhashini;
    env.BHASHINI_USER_ID = prevUserId;
    env.BHASHINI_INFERENCE_API_KEY = prevInferenceKey;
  }
});

test('WeatherMitra handles demo forecast, invalid query, external timeout (504), and upstream error (502)', async () => {
  const demoRes = await fetch(`${baseUrl}/api/weather?demo=true&location=Guntur`);
  const demoJson = (await demoRes.json()) as {
    meta: { mode: string };
    data: { daily: unknown[]; isDemoData: boolean };
  };
  assert.equal(demoRes.status, 200);
  assert.equal(demoJson.meta.mode, 'demo');
  assert.equal(demoJson.data.isDemoData, true);
  assert.equal(demoJson.data.daily.length, 7);

  const badQuery = await fetch(`${baseUrl}/api/weather?latitude=16.3`);
  assert.equal(badQuery.status, 400);

  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('open-meteo.com')) {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const timeoutRes = await fetch(`${baseUrl}/api/weather?latitude=17.11&longitude=79.11`);
    if (env.DEMO_MODE === 'true') {
      assert.equal(timeoutRes.status, 200);
      const provider = new OpenMeteoWeatherProvider();
      await assert.rejects(
        () => provider.fetchForecast({ latitude: 17.11, longitude: 79.11 }),
        (err: unknown) => (err as { statusCode?: number }).statusCode === 504
      );
    } else {
      assert.equal(timeoutRes.status, 504);
    }

    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('open-meteo.com')) {
        return new Response('Upstream error', { status: 500 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const upstreamErrRes = await fetch(`${baseUrl}/api/weather?latitude=17.22&longitude=79.22`);
    if (env.DEMO_MODE === 'true') {
      assert.equal(upstreamErrRes.status, 200);
      const provider = new OpenMeteoWeatherProvider();
      await assert.rejects(
        () => provider.fetchForecast({ latitude: 17.22, longitude: 79.22 }),
        (err: unknown) => (err as { statusCode?: number }).statusCode === 502
      );
    } else {
      assert.equal(upstreamErrRes.status, 502);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JalAdvisor validates inputs and returns transparent factors without inventing soil moisture', async () => {
  const res = await fetch(`${baseUrl}/api/water/advice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      crop: 'Groundnut',
      cropStage: 'Flowering',
      soilType: 'Red Soil',
      irrigationMethod: 'Drip Irrigation',
      waterScarcity: true,
      language: 'en',
    }),
  });
  const json = (await res.json()) as {
    data: { soilMoistureStatus: string; factors: unknown[]; uncertainties: string[] };
  };
  assert.equal(res.status, 200);
  assert.equal(json.data.soilMoistureStatus, 'not_provided');
  assert.ok(json.data.factors.length >= 4);
  assert.ok(json.data.uncertainties.length >= 1);

  const badWater = await fetch(`${baseUrl}/api/water/advice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      crop: 'Paddy',
      cropStage: 'Vegetative',
      soilType: 'Alluvial',
      irrigationMethod: 'Canal / Borewell',
      soilMoisturePercent: 150,
    }),
  });
  assert.equal(badWater.status, 400);
});

test('Phase 2A: Weather cache keys distinguish locations and providers, and Demo Mode validates and preserves explicit locations', async () => {
  const gunturKey = buildLocationKey({ locationQuery: 'Guntur, Andhra Pradesh' }, 'open-meteo');
  const warangalKey = buildLocationKey({ locationQuery: 'Warangal, Telangana' }, 'open-meteo');
  const imdGunturKey = buildLocationKey({ locationQuery: 'Guntur, Andhra Pradesh' }, 'imd');
  const coordA = buildLocationKey({ latitude: 16.3067, longitude: 80.4365 }, 'open-meteo');
  const coordB = buildLocationKey({ latitude: 16.3101, longitude: 80.4402 }, 'open-meteo');

  assert.notEqual(gunturKey, warangalKey);
  assert.notEqual(gunturKey, imdGunturKey);
  assert.notEqual(coordA, coordB);
  assert.ok(gunturKey.startsWith('open-meteo:'));
  assert.ok(imdGunturKey.startsWith('imd:'));

  // Invalid location inputs fail validation cleanly
  for (const invalidLoc of ['1234', '???', 'a', '']) {
    const res = await fetch(`${baseUrl}/api/weather?location=${encodeURIComponent(invalidLoc)}`);
    assert.equal(res.status, 400, `Expected 400 for invalid location "${invalidLoc}"`);
  }

  const missingLocRes = await fetch(`${baseUrl}/api/weather`);
  assert.equal(missingLocRes.status, 400);

  // Explicit GPS coordinates in Demo Mode preserve coordinates instead of hardcoding Guntur
  const gpsDemoRes = await fetch(
    `${baseUrl}/api/weather?latitude=17.3850&longitude=78.4867&location=${encodeURIComponent('Current GPS Location')}`
  );
  const gpsDemoJson = (await gpsDemoRes.json()) as {
    data: { locationLabel: string; coordinates: { latitude: number; longitude: number } };
  };
  assert.equal(gpsDemoRes.status, 200);
  assert.equal(gpsDemoJson.data.coordinates.latitude, 17.385);
  assert.equal(gpsDemoJson.data.coordinates.longitude, 78.4867);
  assert.ok(gpsDemoJson.data.locationLabel.includes('17.3850'));
});

test('Phase 2A: Explicit location overrides saved farmer coordinates in WeatherMitra & JalAdvisor, switches cleanly, and rejects unresolvable places', async () => {
  const prevDemoMode = env.DEMO_MODE;
  env.DEMO_MODE = 'auto';
  clearWeatherMemoryCache();

  // Create farmer with saved coordinates in Guntur, AP
  const farmerRes = await fetch(`${baseUrl}/api/farmers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Location Priority Farmer',
      preferredLanguage: 'te',
      village: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      coordinates: { latitude: 16.243, longitude: 80.64 },
      landAreaAcres: 3,
      crop: 'Paddy',
      soilType: 'Alluvial',
      irrigationMethod: 'Canal / Borewell',
    }),
  });
  const farmerJson = (await farmerRes.json()) as { data: { id: string } };
  assert.equal(farmerRes.status, 201);
  const farmerId = farmerJson.data.id;

  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('geocoding-api.open-meteo.com')) {
        const parsed = new URL(url);
        const name = (parsed.searchParams.get('name') || '').toLowerCase();
        if (name.includes('warangal')) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  name: 'Warangal',
                  admin2: 'Warangal',
                  admin1: 'Telangana',
                  country_code: 'IN',
                  latitude: 17.9689,
                  longitude: 79.5941,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (name.includes('guntur') || name.includes('tenali')) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  name: 'Guntur',
                  admin2: 'Guntur',
                  admin1: 'Andhra Pradesh',
                  country_code: 'IN',
                  latitude: 16.3067,
                  longitude: 80.4365,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('api.open-meteo.com/v1/forecast')) {
        const parsed = new URL(url);
        const lat = Number(parsed.searchParams.get('latitude'));
        const lon = Number(parsed.searchParams.get('longitude'));
        const isWarangal = Math.abs(lat - 17.9689) < 0.2;
        const isGps = Math.abs(lat - 15.8281) < 0.2;
        const temp = isWarangal ? 37.2 : isGps ? 28.4 : 31.1;
        const rainProb = isWarangal ? 15 : isGps ? 80 : 30;
        const rainMm = isWarangal ? 0.2 : isGps ? 18.0 : 2.0;

        return new Response(
          JSON.stringify({
            latitude: lat,
            longitude: lon,
            timezone: 'Asia/Kolkata',
            current: {
              time: '2026-07-01T10:00',
              temperature_2m: temp,
              relative_humidity_2m: 60,
              precipitation: 0,
              weather_code: isGps ? 61 : 2,
              wind_speed_10m: 10,
              wind_direction_10m: 120,
            },
            daily: {
              time: [
                '2026-07-01',
                '2026-07-02',
                '2026-07-03',
                '2026-07-04',
                '2026-07-05',
                '2026-07-06',
                '2026-07-07',
              ],
              weather_code: [2, 2, 2, 2, 2, 2, 2],
              temperature_2m_max: [temp + 2, temp + 1, temp, temp, temp, temp, temp],
              temperature_2m_min: [24, 24, 24, 24, 24, 24, 24],
              precipitation_sum: [rainMm, 0, 0, 0, 0, 0, 0],
              precipitation_probability_max: [rainProb, 10, 10, 10, 10, 10, 10],
              wind_speed_10m_max: [12, 12, 12, 12, 12, 12, 12],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return originalFetch(input, init);
    }) as typeof fetch;

    // 1. Saved farmer coordinates used when no explicit location provided
    const savedWeatherRes = await fetch(
      `${baseUrl}/api/weather?farmerId=${encodeURIComponent(farmerId)}`
    );
    const savedWeatherJson = (await savedWeatherRes.json()) as {
      data: { coordinates: { latitude: number }; current: { temperatureC: number } };
    };
    assert.equal(savedWeatherRes.status, 200);
    assert.equal(savedWeatherJson.data.coordinates.latitude, 16.243);
    assert.equal(savedWeatherJson.data.current.temperatureC, 31.1);

    // 2. Explicit searched location overrides saved farmer coordinates
    const warangalRes = await fetch(
      `${baseUrl}/api/weather?farmerId=${encodeURIComponent(farmerId)}&location=Warangal`
    );
    const warangalJson = (await warangalRes.json()) as {
      data: {
        locationLabel: string;
        coordinates: { latitude: number; longitude: number };
        current: { temperatureC: number };
      };
    };
    assert.equal(warangalRes.status, 200);
    assert.ok(warangalJson.data.locationLabel.includes('Warangal'));
    assert.equal(warangalJson.data.coordinates.latitude, 17.9689);
    assert.equal(warangalJson.data.current.temperatureC, 37.2);

    // 3. Switching to another location (Guntur) returns Guntur's weather, not cached Warangal
    const gunturRes = await fetch(`${baseUrl}/api/weather?location=Guntur`);
    const gunturJson = (await gunturRes.json()) as {
      data: { locationLabel: string; current: { temperatureC: number } };
    };
    assert.equal(gunturRes.status, 200);
    assert.ok(gunturJson.data.locationLabel.includes('Guntur'));
    assert.equal(gunturJson.data.current.temperatureC, 31.1);

    // 4. GPS lookup works cleanly and overrides farmer profile
    const gpsRes = await fetch(
      `${baseUrl}/api/weather?farmerId=${encodeURIComponent(farmerId)}&latitude=15.8281&longitude=78.0373`
    );
    const gpsJson = (await gpsRes.json()) as {
      data: { coordinates: { latitude: number }; current: { temperatureC: number } };
    };
    assert.equal(gpsRes.status, 200);
    assert.equal(gpsJson.data.coordinates.latitude, 15.8281);
    assert.equal(gpsJson.data.current.temperatureC, 28.4);

    // 5. JalAdvisor uses custom location over saved farmer coordinates and indicates locationUsed
    const jalCustomRes = await fetch(`${baseUrl}/api/water/advice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmerId,
        crop: 'Cotton',
        cropStage: 'Flowering',
        soilType: 'Black Cotton',
        irrigationMethod: 'Drip Irrigation',
        location: 'Warangal',
        language: 'en',
      }),
    });
    const jalCustomJson = (await jalCustomRes.json()) as {
      data: {
        weatherUsed: {
          available: boolean;
          locationLabel?: string;
          locationSource?: string;
          currentTempC?: number;
          coordinates?: { latitude: number; longitude: number };
        };
      };
    };
    assert.equal(jalCustomRes.status, 200);
    assert.equal(jalCustomJson.data.weatherUsed.available, true);
    assert.equal(jalCustomJson.data.weatherUsed.locationSource, 'explicit_location');
    assert.ok(jalCustomJson.data.weatherUsed.locationLabel?.includes('Warangal'));
    assert.equal(jalCustomJson.data.weatherUsed.currentTempC, 37.2);
    assert.equal(jalCustomJson.data.weatherUsed.coordinates?.latitude, 17.9689);

    // 6. Unresolvable location returns 404 (never silently returns farmer profile or state center)
    const missingPlaceWeatherRes = await fetch(
      `${baseUrl}/api/weather?farmerId=${encodeURIComponent(farmerId)}&location=${encodeURIComponent('NonExistentVillage999, Telangana')}`
    );
    const missingPlaceWeatherJson = (await missingPlaceWeatherRes.json()) as {
      error: { code: string };
    };
    assert.equal(missingPlaceWeatherRes.status, 404);
    assert.equal(missingPlaceWeatherJson.error.code, 'LOCATION_NOT_FOUND');

    const missingPlaceWaterRes = await fetch(`${baseUrl}/api/water/advice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmerId,
        crop: 'Paddy',
        cropStage: 'Vegetative',
        soilType: 'Alluvial',
        irrigationMethod: 'Canal / Borewell',
        location: 'NonExistentVillage999',
        language: 'en',
      }),
    });
    const missingPlaceWaterJson = (await missingPlaceWaterRes.json()) as {
      error: { code: string };
    };
    assert.equal(missingPlaceWaterRes.status, 404);
    assert.equal(missingPlaceWaterJson.error.code, 'LOCATION_NOT_FOUND');
  } finally {
    globalThis.fetch = originalFetch;
    clearWeatherMemoryCache();
    env.DEMO_MODE = prevDemoMode;
  }
});

test('CropDoctor validates image MIME types, cleans temp files, and communicates uncertainty', async () => {
  const tempDir = path.join(os.tmpdir(), 'rythuvani-ai-uploads');
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const fd = new FormData();
  fd.append('crop', 'Cotton');
  fd.append('symptoms', JSON.stringify(['Brown spots / lesions']));
  fd.append('language', 'en');
  fd.append('image', new Blob([pngBytes], { type: 'image/png' }), 'cotton-leaf.png');

  const res = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd });
  const json = (await res.json()) as {
    data: { imageAnalyzed: boolean; confidenceLevel: string; expertReferral: string };
  };
  assert.equal(res.status, 200);
  assert.equal(json.data.imageAnalyzed, true);
  assert.equal(json.data.confidenceLevel, 'unavailable');
  assert.ok(json.data.expertReferral.includes('KVK'));
  const leftover = fs.existsSync(tempDir) ? fs.readdirSync(tempDir) : [];
  assert.equal(leftover.length, 0);

  const badFd = new FormData();
  badFd.append('crop', 'Cotton');
  badFd.append('image', new Blob(['not-an-image'], { type: 'text/plain' }), 'test.txt');
  const badRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: badFd });
  assert.equal(badRes.status, 400);
});

test('Phase 2C: Image format helpers validate JPEG/PNG/WebP aliases, signatures, empty/malformed buffers, and missing MIME extensions', () => {
  assert.equal(normalizeImageMimeType('image/jpg'), 'image/jpeg');
  assert.equal(normalizeImageMimeType('image/pjpeg'), 'image/jpeg');
  assert.equal(normalizeImageMimeType('image/x-png'), 'image/png');
  assert.equal(normalizeImageMimeType('IMAGE/WEBP; charset=utf-8'), 'image/webp');

  assert.equal(
    isAllowedImageUploadCandidate({ mimetype: 'image/jpg', originalname: 'leaf.jpg' }),
    true
  );
  assert.equal(
    isAllowedImageUploadCandidate({ mimetype: '', originalname: 'camera.jpeg' }),
    true
  );
  assert.equal(
    isAllowedImageUploadCandidate({
      mimetype: 'application/octet-stream',
      originalname: 'leaf.webp',
    }),
    true
  );
  assert.equal(
    isAllowedImageUploadCandidate({
      mimetype: 'application/octet-stream',
      originalname: 'payload.exe',
    }),
    false
  );
  assert.equal(
    isAllowedImageUploadCandidate({ mimetype: 'image/svg+xml', originalname: 'vector.svg' }),
    false
  );

  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webpBuf = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

  assert.equal(detectImageMimeFromBuffer(jpegBuf), 'image/jpeg');
  assert.equal(detectImageMimeFromBuffer(pngBuf), 'image/png');
  assert.equal(detectImageMimeFromBuffer(webpBuf), 'image/webp');
  assert.equal(detectImageMimeFromBuffer(Buffer.from('<html>not-img</html>')), null);

  assert.throws(
    () =>
      resolveUploadedImageMimeType({
        buffer: Buffer.alloc(0),
        mimetype: 'image/jpeg',
        originalname: 'empty.jpg',
      }),
    (err: unknown) => (err as { code?: string }).code === 'EMPTY_IMAGE_FILE'
  );

  assert.throws(
    () =>
      resolveUploadedImageMimeType({
        buffer: Buffer.from('not-a-real-jpeg'),
        mimetype: 'image/jpeg',
        originalname: 'spoof.jpg',
      }),
    (err: unknown) => (err as { code?: string }).code === 'INVALID_IMAGE_FILE'
  );
});

test('Phase 2C: CropDoctor supports JPEG/JPG/PNG/WebP + alias uploads, rejects empty/malformed/oversized/missing-crop inputs, and cleans temp files on every failure', async () => {
  const tempDir = path.join(os.tmpdir(), 'rythuvani-ai-uploads');
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webpBuf = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

  // 1. Supported image formats and mobile MIME aliases
  const validUploads = [
    { bytes: jpegBuf, mime: 'image/jpeg', name: 'leaf.jpeg', expectedMime: 'image/jpeg' },
    { bytes: jpegBuf, mime: 'image/jpg', name: 'leaf.jpg', expectedMime: 'image/jpeg' },
    { bytes: pngBuf, mime: 'image/png', name: 'leaf.png', expectedMime: 'image/png' },
    { bytes: pngBuf, mime: 'image/x-png', name: 'leaf.png', expectedMime: 'image/png' },
    { bytes: webpBuf, mime: 'image/webp', name: 'leaf.webp', expectedMime: 'image/webp' },
    {
      bytes: jpegBuf,
      mime: 'application/octet-stream',
      name: 'mobile-cam.jpg',
      expectedMime: 'image/jpeg',
    },
  ];

  for (const item of validUploads) {
    const fd = new FormData();
    fd.append('crop', 'Cotton');
    fd.append('cropStage', 'Flowering');
    fd.append('language', 'en');
    fd.append('image', new Blob([item.bytes], { type: item.mime }), item.name);

    const res = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd });
    const json = (await res.json()) as {
      meta: { mode: string; persisted: boolean };
      data: {
        imageAnalyzed: boolean;
        imageMimeType: string;
        confidenceLevel: string;
        isDemoData: boolean;
      };
    };
    assert.equal(res.status, 200, `Expected 200 for ${item.mime} (${item.name})`);
    assert.equal(json.meta.mode, 'demo');
    assert.equal(json.meta.persisted, false);
    assert.equal(json.data.imageAnalyzed, true);
    assert.equal(json.data.imageMimeType, item.expectedMime);
    assert.equal(json.data.confidenceLevel, 'unavailable');
    assert.equal(json.data.isDemoData, true);
  }

  // 2. Empty (0-byte) image file rejected & temp file cleaned up
  const emptyFd = new FormData();
  emptyFd.append('crop', 'Paddy');
  emptyFd.append('image', new Blob([], { type: 'image/jpeg' }), 'empty.jpg');
  const emptyRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: emptyFd });
  const emptyJson = (await emptyRes.json()) as { error: { code: string } };
  assert.equal(emptyRes.status, 400);
  assert.equal(emptyJson.error.code, 'EMPTY_IMAGE_FILE');

  // 3. Malformed / spoofed image bytes rejected & temp file cleaned up
  const malformedFd = new FormData();
  malformedFd.append('crop', 'Paddy');
  malformedFd.append('image', new Blob(['fake-image-payload'], { type: 'image/jpeg' }), 'fake.jpg');
  const malformedRes = await fetch(`${baseUrl}/api/crop/analyze`, {
    method: 'POST',
    body: malformedFd,
  });
  const malformedJson = (await malformedRes.json()) as { error: { code: string } };
  assert.equal(malformedRes.status, 400);
  assert.equal(malformedJson.error.code, 'INVALID_IMAGE_FILE');

  // 4. Unsupported MIME types rejected
  for (const badMime of ['image/svg+xml', 'image/gif', 'text/plain']) {
    const badFd = new FormData();
    badFd.append('crop', 'Paddy');
    badFd.append('image', new Blob(['payload'], { type: badMime }), 'bad.bin');
    const badRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: badFd });
    assert.equal(badRes.status, 400, `Expected 400 for ${badMime}`);
  }

  // 5. Files exceeding 5 MB rejected
  const oversizedBytes = Buffer.alloc(env.MAX_UPLOAD_SIZE_MB * 1024 * 1024 + 1024, 0xff);
  const bigFd = new FormData();
  bigFd.append('crop', 'Paddy');
  bigFd.append('image', new Blob([oversizedBytes], { type: 'image/jpeg' }), 'oversized.jpg');
  const bigRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: bigFd });
  const bigJson = (await bigRes.json()) as { error: { code: string } };
  assert.equal(bigRes.status, 400);
  assert.equal(bigJson.error.code, 'UPLOAD_LIMIT_FILE_SIZE');

  // 6. Missing crop name with valid uploaded file cleans up temp file
  const missingCropFd = new FormData();
  missingCropFd.append('crop', '');
  missingCropFd.append('image', new Blob([pngBuf], { type: 'image/png' }), 'leaf.png');
  const missingCropRes = await fetch(`${baseUrl}/api/crop/analyze`, {
    method: 'POST',
    body: missingCropFd,
  });
  assert.equal(missingCropRes.status, 400);

  // 7. Analysis upstream failure in live Gemini mode cleans up temp file
  const prevDemoMode = env.DEMO_MODE;
  const prevHasGemini = integrationFlags.hasGeminiKey;
  const prevGeminiKey = env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;
  try {
    env.DEMO_MODE = 'auto';
    integrationFlags.hasGeminiKey = true;
    env.GEMINI_API_KEY = 'fake-test-key-for-failure-cleanup';
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({ error: { message: 'Upstream failure' } }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const failLiveFd = new FormData();
    failLiveFd.append('crop', 'Tomato');
    failLiveFd.append('image', new Blob([jpegBuf], { type: 'image/jpeg' }), 'tomato.jpg');
    const failLiveRes = await fetch(`${baseUrl}/api/crop/analyze`, {
      method: 'POST',
      body: failLiveFd,
    });
    assert.equal(failLiveRes.status, 502);
  } finally {
    globalThis.fetch = originalFetch;
    env.DEMO_MODE = prevDemoMode;
    integrationFlags.hasGeminiKey = prevHasGemini;
    env.GEMINI_API_KEY = prevGeminiKey;
  }

  const leftover = fs.existsSync(tempDir) ? fs.readdirSync(tempDir) : [];
  assert.equal(leftover.length, 0, `Expected 0 leftover temp files, found: ${leftover.join(', ')}`);
});

test('Phase 2C: Crop analysis history supports empty state, descending order, pagination, query validation, and strict farmer isolation', async () => {
  const createFarmer = async (name: string) => {
    const res = await fetch(`${baseUrl}/api/farmers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: name,
        preferredLanguage: 'en',
        village: 'Tenali',
        district: 'Guntur',
        state: 'Andhra Pradesh',
        landAreaAcres: 2,
        crop: 'Paddy',
        soilType: 'Alluvial',
        irrigationMethod: 'Canal / Borewell',
      }),
    });
    const json = (await res.json()) as { data: { id: string } };
    assert.equal(res.status, 201);
    return json.data.id;
  };

  const farmerA = await createFarmer('History Farmer A');
  const farmerB = await createFarmer('History Farmer B');

  // 1. Empty history for newly created farmer
  const emptyHistoryRes = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerA)}`
  );
  const emptyHistoryJson = (await emptyHistoryRes.json()) as {
    meta: { mode: string; persisted: boolean };
    data: {
      reports: unknown[];
      pagination: { page: number; total: number; totalPages: number; hasMore: boolean };
    };
  };
  assert.equal(emptyHistoryRes.status, 200);
  assert.equal(emptyHistoryJson.meta.mode, 'demo');
  assert.equal(emptyHistoryJson.meta.persisted, false);
  assert.equal(emptyHistoryJson.data.reports.length, 0);
  assert.equal(emptyHistoryJson.data.pagination.total, 0);
  assert.equal(emptyHistoryJson.data.pagination.hasMore, false);

  // 2. Submit 3 reports for Farmer A and 1 distinct report for Farmer B
  for (const cropLabel of ['Paddy Entry 1', 'Cotton Entry 2', 'Chilli Entry 3']) {
    const fd = new FormData();
    fd.append('farmerId', farmerA);
    fd.append('crop', cropLabel);
    fd.append('symptoms', JSON.stringify(['Yellowing leaves']));
    fd.append('language', 'en');
    const analyzeRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd });
    assert.equal(analyzeRes.status, 200);
    await new Promise((r) => setTimeout(r, 5));
  }

  const farmerBFd = new FormData();
  farmerBFd.append('farmerId', farmerB);
  farmerBFd.append('crop', 'Farmer B Secret Crop');
  farmerBFd.append('symptoms', JSON.stringify(['Leaf curling']));
  farmerBFd.append('language', 'en');
  const farmerBAnalyze = await fetch(`${baseUrl}/api/crop/analyze`, {
    method: 'POST',
    body: farmerBFd,
  });
  assert.equal(farmerBAnalyze.status, 200);

  // 3. Verify descending order & pagination (limit=2) for Farmer A
  const page1Res = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerA)}?page=1&limit=2`
  );
  const page1Json = (await page1Res.json()) as {
    data: {
      farmerId: string;
      reports: Array<{ crop: string; farmerId: string; createdAt: string }>;
      pagination: { page: number; limit: number; total: number; totalPages: number; hasMore: boolean };
    };
  };
  assert.equal(page1Res.status, 200);
  assert.equal(page1Json.data.pagination.total, 3);
  assert.equal(page1Json.data.pagination.totalPages, 2);
  assert.equal(page1Json.data.pagination.hasMore, true);
  assert.equal(page1Json.data.reports.length, 2);
  assert.equal(page1Json.data.reports[0].crop, 'Chilli Entry 3');
  assert.equal(page1Json.data.reports[1].crop, 'Cotton Entry 2');
  assert.ok(page1Json.data.reports.every((r) => r.farmerId === farmerA));

  const page2Res = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerA)}?page=2&limit=2`
  );
  const page2Json = (await page2Res.json()) as {
    data: {
      reports: Array<{ crop: string; farmerId: string }>;
      pagination: { page: number; hasMore: boolean };
    };
  };
  assert.equal(page2Res.status, 200);
  assert.equal(page2Json.data.pagination.hasMore, false);
  assert.equal(page2Json.data.reports.length, 1);
  assert.equal(page2Json.data.reports[0].crop, 'Paddy Entry 1');

  // 4. Verify Farmer B isolation (only sees own report, never Farmer A's)
  const farmerBHistoryRes = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerB)}`
  );
  const farmerBHistoryJson = (await farmerBHistoryRes.json()) as {
    data: { reports: Array<{ crop: string; farmerId: string }> };
  };
  assert.equal(farmerBHistoryRes.status, 200);
  assert.equal(farmerBHistoryJson.data.reports.length, 1);
  assert.equal(farmerBHistoryJson.data.reports[0].crop, 'Farmer B Secret Crop');
  assert.equal(farmerBHistoryJson.data.reports[0].farmerId, farmerB);

  // 5. Validation & unknown farmer checks
  const missingFarmerRes = await fetch(`${baseUrl}/api/crop/reports/demo-farmer-does-not-exist`);
  assert.equal(missingFarmerRes.status, 404);

  const badLimitRes = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerA)}?limit=0`
  );
  assert.equal(badLimitRes.status, 400);

  const extraParamRes = await fetch(
    `${baseUrl}/api/crop/reports/${encodeURIComponent(farmerA)}?unexpected=1`
  );
  assert.equal(extraParamRes.status, 400);
});

test('Phase 2C: Live MongoDB CropReport persistence & history path persists reports, sorts descending, paginates, and isolates farmers', async () => {
  const prevDemoMode = env.DEMO_MODE;
  const conn = mongoose.connection as unknown as { readyState: number };
  const prevReadyState = conn.readyState;

  const origFarmerExists = FarmerProfile.exists.bind(FarmerProfile);
  const origCropCreate = CropReport.create.bind(CropReport);
  const origCropFind = CropReport.find.bind(CropReport);
  const origCropCount = CropReport.countDocuments.bind(CropReport);

  const validFarmerAId = new mongoose.Types.ObjectId();
  const validFarmerBId = new mongoose.Types.ObjectId();
  const storedDocs: Array<Record<string, unknown>> = [];

  try {
    env.DEMO_MODE = 'auto';
    conn.readyState = 1;

    (FarmerProfile as unknown as { exists: (q: { _id: string }) => Promise<unknown> }).exists =
      async (q) => {
        if (String(q._id) === String(validFarmerAId) || String(q._id) === String(validFarmerBId)) {
          return { _id: q._id };
        }
        return null;
      };

    (CropReport as unknown as { create: (doc: Record<string, unknown>) => Promise<unknown> }).create =
      async (doc) => {
        const now = new Date(Date.now() + storedDocs.length * 1000);
        const created = {
          ...doc,
          _id: new mongoose.Types.ObjectId(),
          createdAt: now,
          updatedAt: now,
        };
        storedDocs.push(created);
        return created;
      };

    (CropReport as unknown as { find: (filter: { farmerId: string }) => unknown }).find = (
      filter
    ) => {
      let matching = storedDocs.filter((d) => String(d.farmerId) === String(filter.farmerId));
      const chain = {
        sort: () => {
          matching = [...matching].sort(
            (a, b) =>
              (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime()
          );
          return chain;
        },
        skip: (n: number) => {
          matching = matching.slice(n);
          return chain;
        },
        limit: async (n: number) => matching.slice(0, n),
      };
      return chain;
    };

    (
      CropReport as unknown as { countDocuments: (filter: { farmerId: string }) => Promise<number> }
    ).countDocuments = async (filter) =>
      storedDocs.filter((d) => String(d.farmerId) === String(filter.farmerId)).length;

    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fd1 = new FormData();
    fd1.append('farmerId', String(validFarmerAId));
    fd1.append('crop', 'Paddy Mongo 1');
    fd1.append('symptoms', JSON.stringify(['Yellowing leaves']));
    fd1.append('image', new Blob([pngBuf], { type: 'image/png' }), 'paddy1.png');

    const saveRes1 = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd1 });
    const saveJson1 = (await saveRes1.json()) as {
      meta: { persisted: boolean };
      data: { id: string; crop: string };
    };
    assert.equal(saveRes1.status, 200);
    assert.equal(saveJson1.meta.persisted, true);
    assert.equal(storedDocs.length, 1);

    const fd2 = new FormData();
    fd2.append('farmerId', String(validFarmerAId));
    fd2.append('crop', 'Paddy Mongo 2');
    fd2.append('symptoms', JSON.stringify(['Leaf curling']));
    const saveRes2 = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd2 });
    assert.equal(saveRes2.status, 200);

    const historyRes = await fetch(
      `${baseUrl}/api/crop/reports/${String(validFarmerAId)}?page=1&limit=1`
    );
    const historyJson = (await historyRes.json()) as {
      meta: { persisted: boolean; source: string };
      data: {
        reports: Array<{ crop: string; farmerId: string }>;
        pagination: { total: number; totalPages: number; hasMore: boolean };
      };
    };
    assert.equal(historyRes.status, 200);
    assert.equal(historyJson.meta.persisted, true);
    assert.equal(historyJson.meta.source, 'MongoDB Atlas (Mongoose)');
    assert.equal(historyJson.data.pagination.total, 2);
    assert.equal(historyJson.data.pagination.totalPages, 2);
    assert.equal(historyJson.data.pagination.hasMore, true);
    assert.equal(historyJson.data.reports[0].crop, 'Paddy Mongo 2');

    // Invalid ObjectId in live DB mode returns 400 INVALID_FARMER_ID
    const invalidIdRes = await fetch(`${baseUrl}/api/crop/reports/not-an-object-id`);
    const invalidIdJson = (await invalidIdRes.json()) as { error: { code: string } };
    assert.equal(invalidIdRes.status, 400);
    assert.equal(invalidIdJson.error.code, 'INVALID_FARMER_ID');

    // Farmer B sees 0 reports
    const isolatedBRes = await fetch(`${baseUrl}/api/crop/reports/${String(validFarmerBId)}`);
    const isolatedBJson = (await isolatedBRes.json()) as {
      data: { reports: unknown[]; pagination: { total: number } };
    };
    assert.equal(isolatedBRes.status, 200);
    assert.equal(isolatedBJson.data.pagination.total, 0);
    assert.equal(isolatedBJson.data.reports.length, 0);
  } finally {
    env.DEMO_MODE = prevDemoMode;
    conn.readyState = prevReadyState;
    (FarmerProfile as unknown as { exists: typeof origFarmerExists }).exists = origFarmerExists;
    (CropReport as unknown as { create: typeof origCropCreate }).create = origCropCreate;
    (CropReport as unknown as { find: typeof origCropFind }).find = origCropFind;
    (CropReport as unknown as { countDocuments: typeof origCropCount }).countDocuments =
      origCropCount;
  }
});

test('MarketMitra, SchemeMitra, and GramUdyam endpoints behave accurately', async () => {
  const mktRes = await fetch(`${baseUrl}/api/market/prices?commodity=Cotton`);
  const mktJson = (await mktRes.json()) as {
    data: { providerStatus: string; isDemoData: boolean; records: unknown[] };
  };
  assert.equal(mktRes.status, 200);
  assert.ok(
    mktJson.data.providerStatus === 'credentials_unavailable' ||
      mktJson.data.providerStatus === 'demo_mode'
  );
  assert.equal(mktJson.data.isDemoData, true);
  assert.ok(mktJson.data.records.length >= 1);

  const schListRes = await fetch(`${baseUrl}/api/schemes?q=PM-KISAN`);
  const schList = (await schListRes.json()) as {
    data: { total: number; schemes: Array<{ id: string }> };
  };
  assert.equal(schListRes.status, 200);
  assert.ok(schList.data.total >= 1);
  assert.ok(schList.data.schemes.some((s) => s.id === 'pm-kisan'));

  const schCentralRes = await fetch(`${baseUrl}/api/schemes?q=PM-KISAN&level=central`);
  const schCentral = (await schCentralRes.json()) as { data: { total: number } };
  assert.equal(schCentralRes.status, 200);
  assert.equal(schCentral.data.total, 1);

  const schDetailRes = await fetch(`${baseUrl}/api/schemes/pmfby`);
  assert.equal(schDetailRes.status, 200);

  const schMissingRes = await fetch(`${baseUrl}/api/schemes/invalid-scheme`);
  assert.equal(schMissingRes.status, 404);

  const ideasRes = await fetch(`${baseUrl}/api/prosperity/ideas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resources: ['Millets / Grains'],
      budgetInr: 40000,
      location: 'Guntur',
      interests: ['Small-Scale Food Processing'],
      language: 'en',
    }),
  });
  assert.equal(ideasRes.status, 200);

  const estRes = await fetch(`${baseUrl}/api/prosperity/estimate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ideaTitle: 'Millet Flour',
      setupEquipmentCostInr: 30000,
      workingCapitalBufferInr: 5000,
      monthlyRawMaterialCostInr: 10000,
      monthlyLaborAndUtilityCostInr: 4000,
      monthlyPackagingAndTransportInr: 1000,
      estimatedMonthlyUnits: 300,
      estimatedSellingPricePerUnitInr: 70,
    }),
  });
  const estJson = (await estRes.json()) as {
    data: { label: string; outputs: { estimatedMonthlyNetMarginInr: number } };
  };
  assert.equal(estRes.status, 200);
  assert.equal(estJson.data.label, 'ESTIMATE ONLY');
  assert.equal(estJson.data.outputs.estimatedMonthlyNetMarginInr, 6000);
});

test('DEMO_MODE=true prevents live Gemini requests even when GEMINI_API_KEY is set', async () => {
  const prevDemoMode = env.DEMO_MODE;
  const prevHasGemini = integrationFlags.hasGeminiKey;

  env.DEMO_MODE = 'true';
  integrationFlags.hasGeminiKey = true;

  try {
    assert.equal(isGeminiLiveEnabled(), false);

    const caps = getCapabilities(false);
    assert.equal(caps.demoMode.enabled, true);
    assert.equal(caps.demoMode.strategy, 'forced');
    assert.equal(caps.capabilities.gemini.configured, false);
    assert.equal(caps.capabilities.gemini.mode, 'demo');

    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson = (await healthRes.json()) as {
      data: {
        demoMode: { enabled: boolean; strategy: string };
        capabilities: { gemini: { configured: boolean; mode: string } };
      };
    };
    assert.equal(healthRes.status, 200);
    assert.equal(healthJson.data.demoMode.enabled, true);
    assert.equal(healthJson.data.demoMode.strategy, 'forced');
    assert.equal(healthJson.data.capabilities.gemini.configured, false);
    assert.equal(healthJson.data.capabilities.gemini.mode, 'demo');

    const voiceRes = await fetch(`${baseUrl}/api/voice-krishi/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Irrigation advice for paddy', language: 'en' }),
    });
    const voiceJson = (await voiceRes.json()) as { meta: { mode: string } };
    assert.equal(voiceRes.status, 200);
    assert.equal(voiceJson.meta.mode, 'demo');

    const fd = new FormData();
    fd.append('crop', 'Paddy');
    fd.append('symptoms', JSON.stringify(['Yellowing leaves']));
    fd.append('language', 'en');
    const cropRes = await fetch(`${baseUrl}/api/crop/analyze`, { method: 'POST', body: fd });
    const cropJson = (await cropRes.json()) as { meta: { mode: string } };
    assert.equal(cropRes.status, 200);
    assert.equal(cropJson.meta.mode, 'demo');

    const ideasRes = await fetch(`${baseUrl}/api/prosperity/ideas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resources: ['Paddy Straw / Crop Residue'],
        budgetInr: 25000,
        location: 'Guntur',
        interests: ['Agricultural Waste Utilization'],
        language: 'en',
      }),
    });
    const ideasJson = (await ideasRes.json()) as { meta: { mode: string } };
    assert.equal(ideasRes.status, 200);
    assert.equal(ideasJson.meta.mode, 'demo');
  } finally {
    env.DEMO_MODE = prevDemoMode;
    integrationFlags.hasGeminiKey = prevHasGemini;
  }
});

test('Phase 2D: Commodity normalization and market price/date/trend helpers validate independently and never combine distinct commodities', () => {
  assert.equal(commoditiesMatch('Paddy', 'Paddy(Dhan)(Common)'), true);
  assert.equal(commoditiesMatch('dhan', 'Paddy(Dhan)(Common)'), true);
  assert.equal(commoditiesMatch('Chilli', 'Dry Chillies'), true);
  assert.equal(commoditiesMatch('Red Chillies', 'Dry Chillies'), true);
  assert.equal(commoditiesMatch('Maize', 'Corn'), true);
  assert.equal(commoditiesMatch('Turmeric', 'Pasupu'), true);
  assert.equal(commoditiesMatch('Cotton', 'Kapas'), true);
  assert.equal(commoditiesMatch('Groundnut', 'Peanut'), true);

  assert.equal(normalizeCommodityName('Paddy').agmarknetQuery, 'Paddy(Dhan)(Common)');
  assert.equal(normalizeCommodityName('Chilli').agmarknetQuery, 'Dry Chillies');

  // Distinct commodities must never collide
  assert.equal(commoditiesMatch('Cotton', 'Cotton Seed'), false);
  assert.equal(commoditiesMatch('Groundnut', 'Groundnut Oil'), false);
  assert.equal(commoditiesMatch('Dry Chillies', 'Green Chilli'), false);
  assert.equal(commoditiesMatch('Paddy', 'Wheat'), false);

  // Price parsing handles NA/empty/malformed safely
  assert.equal(parseMarketPriceNumber('NA'), null);
  assert.equal(parseMarketPriceNumber('N/A'), null);
  assert.equal(parseMarketPriceNumber(''), null);
  assert.equal(parseMarketPriceNumber('-'), null);
  assert.equal(parseMarketPriceNumber(null), null);
  assert.equal(parseMarketPriceNumber(-10), null);
  assert.equal(parseMarketPriceNumber(0), null);
  assert.equal(parseMarketPriceNumber('2,450.5'), 2450.5);

  const partial = validateMinMaxModalPrices({
    minPrice: 'NA',
    maxPrice: '',
    modalPrice: '2340',
  });
  assert.equal(partial.minPrice, null);
  assert.equal(partial.maxPrice, null);
  assert.equal(partial.modalPrice, 2340);
  assert.equal(partial.hasAnyValidPrice, true);

  const inverted = validateMinMaxModalPrices({
    minPrice: 3000,
    maxPrice: 2000,
    modalPrice: 2500,
  });
  assert.equal(inverted.minPrice, null);
  assert.equal(inverted.maxPrice, null);
  assert.equal(inverted.modalPrice, 2500);

  // Arrival date validation
  assert.equal(parseMarketArrivalDate('15/07/2026')?.isoDate, '2026-07-15');
  assert.equal(parseMarketArrivalDate('2026-07-16')?.isoDate, '2026-07-16');
  assert.equal(parseMarketArrivalDate('31/02/2026'), null);
  assert.equal(parseMarketArrivalDate('Sample Date'), null);

  // Comparison skips null values without NaN
  const comparison = buildMarketComparison([
    {
      commodity: 'Paddy(Dhan)(Common)',
      variety: 'Common',
      grade: 'FAQ',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      market: 'Tenali',
      minPrice: null,
      maxPrice: null,
      modalPrice: 2300,
      unit: 'INR/Quintal',
      arrivalDate: '2026-07-15',
      isDemoData: false,
    },
  ]);
  assert.equal(comparison.marketCount, 1);
  assert.equal(comparison.averageModalPrice, 2300);
  assert.equal(comparison.lowestMinPrice, undefined);

  // Trend requires >= 2 dated live records
  const singlePointTrend = computePriceTrend([
    {
      commodity: 'Paddy(Dhan)(Common)',
      variety: 'Common',
      grade: 'FAQ',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      market: 'Tenali',
      minPrice: 2100,
      maxPrice: 2400,
      modalPrice: 2200,
      unit: 'INR/Quintal',
      arrivalDate: '2026-07-15',
      isDemoData: false,
    },
  ]);
  assert.equal(singlePointTrend.available, false);
  assert.equal(singlePointTrend.direction, 'insufficient_data');

  const multiPointTrend = computePriceTrend([
    {
      commodity: 'Paddy(Dhan)(Common)',
      variety: 'Common',
      grade: 'FAQ',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      market: 'Tenali',
      minPrice: 2000,
      maxPrice: 2200,
      modalPrice: 2100,
      unit: 'INR/Quintal',
      arrivalDate: '2026-07-10',
      isDemoData: false,
    },
    {
      commodity: 'Paddy(Dhan)(Common)',
      variety: 'Common',
      grade: 'FAQ',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      market: 'Tenali',
      minPrice: 2200,
      maxPrice: 2450,
      modalPrice: 2310,
      unit: 'INR/Quintal',
      arrivalDate: '2026-07-15',
      isDemoData: false,
    },
  ]);
  assert.equal(multiPointTrend.available, true);
  assert.equal(multiPointTrend.direction, 'up');
  assert.equal(multiPointTrend.changePercent, 10);
});

test('Phase 2D: MarketMitra endpoints handle normalized Demo filtering, non-leaking locations, partial live data.gov.in fields, and MongoDB history/trend', async () => {
  // 1. Demo Mode matches normalized aliases (Paddy -> Paddy(Dhan)(Common), Chilli -> Dry Chillies, Maize, Turmeric)
  for (const queryCommodity of ['Paddy', 'Chilli', 'Maize', 'Turmeric', 'Cotton', 'Groundnut']) {
    const res = await fetch(
      `${baseUrl}/api/market/prices?commodity=${encodeURIComponent(queryCommodity)}`
    );
    const json = (await res.json()) as {
      data: { records: Array<{ commodity: string; canonicalCommodity?: string; isDemoData: boolean }> };
    };
    assert.equal(res.status, 200);
    assert.ok(json.data.records.length >= 1, `Expected demo record for ${queryCommodity}`);
    assert.equal(json.data.records[0].isDemoData, true);
  }

  // Preserves original provider commodity label
  const paddyRes = await fetch(`${baseUrl}/api/market/prices?commodity=Paddy`);
  const paddyJson = (await paddyRes.json()) as {
    data: { records: Array<{ commodity: string; canonicalCommodity?: string }> };
  };
  assert.equal(paddyJson.data.records[0].commodity, 'Paddy(Dhan)(Common)');
  assert.equal(paddyJson.data.records[0].canonicalCommodity, 'paddy');

  // Unrelated location must return empty list rather than leaking other states
  const mismatchRes = await fetch(
    `${baseUrl}/api/market/prices?commodity=Cotton&state=Maharashtra`
  );
  const mismatchJson = (await mismatchRes.json()) as {
    data: { records: unknown[]; comparison: { marketCount: number } };
  };
  assert.equal(mismatchRes.status, 200);
  assert.equal(mismatchJson.data.records.length, 0);
  assert.equal(mismatchJson.data.comparison.marketCount, 0);

  // Demo Mode history returns honest non-fabricated empty response
  const demoHistoryRes = await fetch(`${baseUrl}/api/market/history?commodity=Paddy`);
  const demoHistoryJson = (await demoHistoryRes.json()) as {
    meta: { mode: string };
    data: { records: unknown[]; trend: { available: boolean; direction: string } };
  };
  assert.equal(demoHistoryRes.status, 200);
  assert.equal(demoHistoryJson.meta.mode, 'demo');
  assert.equal(demoHistoryJson.data.records.length, 0);
  assert.equal(demoHistoryJson.data.trend.available, false);
  assert.equal(demoHistoryJson.data.trend.direction, 'insufficient_data');

  // Invalid date range returns 400
  const badDateRangeRes = await fetch(
    `${baseUrl}/api/market/history?fromDate=2026-07-20&toDate=2026-07-10`
  );
  assert.equal(badDateRangeRes.status, 400);

  // 2. Mocked live data.gov.in + live MongoDB MarketPrice upsert & history retrieval
  const prevDemoMode = env.DEMO_MODE;
  const prevDataGovKey = env.DATA_GOV_IN_API_KEY;
  const conn = mongoose.connection as unknown as { readyState: number };
  const prevReadyState = conn.readyState;
  const originalFetch = globalThis.fetch;
  const origBulkWrite = MarketPrice.bulkWrite.bind(MarketPrice);
  const origFind = MarketPrice.find.bind(MarketPrice);

  const storedMarketDocs: Array<Record<string, unknown>> = [];

  try {
    env.DEMO_MODE = 'auto';
    env.DATA_GOV_IN_API_KEY = 'test-data-gov-key';
    conn.readyState = 1;

    (MarketPrice as unknown as { bulkWrite: (ops: unknown[]) => Promise<unknown> }).bulkWrite =
      async (ops) => {
        for (const op of ops as Array<{
          updateOne: { filter: { dedupeKey: string }; update: { $set: Record<string, unknown> } };
        }>) {
          const existingIdx = storedMarketDocs.findIndex(
            (d) => d.dedupeKey === op.updateOne.filter.dedupeKey
          );
          const payload = {
            ...op.updateOne.update.$set,
            _id: new mongoose.Types.ObjectId(),
          };
          if (existingIdx >= 0) storedMarketDocs[existingIdx] = payload;
          else storedMarketDocs.push(payload);
        }
        return { ok: 1 };
      };

    (MarketPrice as unknown as { find: () => unknown }).find = () => {
      let matching = [...storedMarketDocs];
      const chain = {
        sort: () => {
          matching = matching.sort(
            (a, b) =>
              (a.arrivalDate as Date).getTime() - (b.arrivalDate as Date).getTime()
          );
          return chain;
        },
        limit: async (n: number) => matching.slice(0, n),
      };
      return chain;
    };

    let dayBatch = 1;
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('api.data.gov.in')) {
        const parsedUrl = new URL(url);
        assert.equal(parsedUrl.searchParams.get('filters[commodity]'), 'Paddy(Dhan)(Common)');
        const records =
          dayBatch === 1
            ? [
                {
                  commodity: 'Paddy(Dhan)(Common)',
                  variety: 'Sona Masuri',
                  grade: 'FAQ',
                  state: 'Andhra Pradesh',
                  district: 'Guntur',
                  market: 'Tenali Mandi',
                  arrival_date: '10/07/2026',
                  min_price: 'NA',
                  max_price: '',
                  modal_price: '2100',
                },
                // Duplicate row with same market/date/variety should dedupe
                {
                  commodity: 'Paddy(Dhan)(Common)',
                  variety: 'Sona Masuri',
                  grade: 'FAQ',
                  state: 'Andhra Pradesh',
                  district: 'Guntur',
                  market: 'Tenali Mandi',
                  arrival_date: '10/07/2026',
                  min_price: 'NA',
                  max_price: '',
                  modal_price: '2100',
                },
                // Unrelated state row must be filtered out locally
                {
                  commodity: 'Paddy(Dhan)(Common)',
                  variety: 'Common',
                  state: 'Punjab',
                  district: 'Ludhiana',
                  market: 'Khanna',
                  arrival_date: '10/07/2026',
                  min_price: '2200',
                  max_price: '2400',
                  modal_price: '2300',
                },
              ]
            : [
                {
                  commodity: 'Paddy(Dhan)(Common)',
                  variety: 'Sona Masuri',
                  grade: 'FAQ',
                  state: 'Andhra Pradesh',
                  district: 'Guntur',
                  market: 'Tenali Mandi',
                  arrival_date: '15/07/2026',
                  min_price: '2250',
                  max_price: '2450',
                  modal_price: '2310',
                },
              ];

        return new Response(
          JSON.stringify({
            updated_date: '2026-07-15T09:00:00Z',
            records,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const liveRes1 = await fetch(
      `${baseUrl}/api/market/prices?commodity=Paddy&state=${encodeURIComponent('Andhra Pradesh')}`
    );
    const liveJson1 = (await liveRes1.json()) as {
      meta: { mode: string; persisted: boolean };
      data: {
        isDemoData: boolean;
        records: Array<{
          commodity: string;
          minPrice: number | null;
          maxPrice: number | null;
          modalPrice: number | null;
          arrivalDate: string;
          state: string;
        }>;
      };
    };
    assert.equal(liveRes1.status, 200);
    assert.equal(liveJson1.meta.mode, 'live');
    assert.equal(liveJson1.meta.persisted, true);
    assert.equal(liveJson1.data.isDemoData, false);
    assert.equal(liveJson1.data.records.length, 1);
    assert.equal(liveJson1.data.records[0].commodity, 'Paddy(Dhan)(Common)');
    assert.equal(liveJson1.data.records[0].state, 'Andhra Pradesh');
    assert.equal(liveJson1.data.records[0].minPrice, null);
    assert.equal(liveJson1.data.records[0].maxPrice, null);
    assert.equal(liveJson1.data.records[0].modalPrice, 2100);
    assert.equal(liveJson1.data.records[0].arrivalDate, '2026-07-10');

    dayBatch = 2;
    const liveRes2 = await fetch(
      `${baseUrl}/api/market/prices?commodity=Paddy&state=${encodeURIComponent('Andhra Pradesh')}`
    );
    assert.equal(liveRes2.status, 200);
    assert.equal(storedMarketDocs.length, 2);

    const historyRes = await fetch(
      `${baseUrl}/api/market/history?commodity=Paddy&state=${encodeURIComponent('Andhra Pradesh')}`
    );
    const historyJson = (await historyRes.json()) as {
      meta: { mode: string; persisted: boolean };
      data: {
        records: Array<{ arrivalDate: string; modalPrice: number | null }>;
        trend: {
          available: boolean;
          direction: string;
          pointCount: number;
          changePercent: number;
          firstDate: string;
          lastDate: string;
        };
      };
    };
    assert.equal(historyRes.status, 200);
    assert.equal(historyJson.meta.mode, 'live');
    assert.equal(historyJson.meta.persisted, true);
    assert.equal(historyJson.data.records.length, 2);
    assert.equal(historyJson.data.records[0].arrivalDate, '2026-07-10');
    assert.equal(historyJson.data.records[1].arrivalDate, '2026-07-15');
    assert.equal(historyJson.data.trend.available, true);
    assert.equal(historyJson.data.trend.direction, 'up');
    assert.equal(historyJson.data.trend.pointCount, 2);
    assert.equal(historyJson.data.trend.changePercent, 10);
    assert.equal(historyJson.data.trend.firstDate, '2026-07-10');
    assert.equal(historyJson.data.trend.lastDate, '2026-07-15');
  } finally {
    globalThis.fetch = originalFetch;
    env.DEMO_MODE = prevDemoMode;
    env.DATA_GOV_IN_API_KEY = prevDataGovKey;
    conn.readyState = prevReadyState;
    (MarketPrice as unknown as { bulkWrite: typeof origBulkWrite }).bulkWrite = origBulkWrite;
    (MarketPrice as unknown as { find: typeof origFind }).find = origFind;
  }
});

test('Phase 2E: Government Schemes supports central/state filtering, verified Andhra Pradesh and multi-state schemes, combined queries, and official attributions', async () => {
  // 1. Central filter & search
  const centralRes = await fetch(`${baseUrl}/api/schemes?level=central`);
  const centralJson = (await centralRes.json()) as {
    meta: { disclaimer?: string };
    data: {
      schemes: Array<{ id: string; level: string; officialSourceUrl: string }>;
      categories: string[];
      states: string[];
    };
  };
  assert.equal(centralRes.status, 200);
  assert.equal(centralJson.data.schemes.length, 5);
  assert.ok(centralJson.data.schemes.every((s) => s.level === 'central'));
  assert.ok(centralJson.data.states.includes('Andhra Pradesh'));
  assert.ok(centralJson.meta.disclaimer?.includes('INDICATIVE INFORMATION ONLY'));

  // 2. Strict Andhra Pradesh state schemes
  const apStateRes = await fetch(
    `${baseUrl}/api/schemes?level=state&state=${encodeURIComponent('Andhra Pradesh')}`
  );
  const apStateJson = (await apStateRes.json()) as {
    data: {
      schemes: Array<{
        id: string;
        code: string;
        level: string;
        stateApplicability: string;
        officialSourceUrl: string;
      }>;
    };
  };
  assert.equal(apStateRes.status, 200);
  assert.equal(apStateJson.data.schemes.length, 3);
  assert.ok(
    apStateJson.data.schemes.every(
      (s) => s.level === 'state' && s.stateApplicability === 'Andhra Pradesh'
    )
  );
  assert.ok(apStateJson.data.schemes.some((s) => s.id === 'ap-annadata-sukhibhava'));
  assert.ok(apStateJson.data.schemes.some((s) => s.id === 'ap-apmip'));
  assert.ok(apStateJson.data.schemes.some((s) => s.id === 'ap-ecrop'));
  assert.ok(
    apStateJson.data.schemes.every((s) => /^https:\/\/.*\.ap\.gov\.in\//.test(s.officialSourceUrl))
  );

  // 3. State without level returns both AP state schemes and nationwide central schemes
  const apAllRes = await fetch(
    `${baseUrl}/api/schemes?state=${encodeURIComponent('Andhra Pradesh')}`
  );
  const apAllJson = (await apAllRes.json()) as {
    data: { schemes: Array<{ level: string; stateApplicability: string }> };
  };
  assert.equal(apAllRes.status, 200);
  assert.equal(apAllJson.data.schemes.length, 8);
  assert.ok(
    apAllJson.data.schemes.every(
      (s) => s.level === 'central' || s.stateApplicability === 'Andhra Pradesh'
    )
  );

  // 4. Multi-state coverage (Telangana, Odisha, Maharashtra)
  for (const stateName of ['Telangana', 'Odisha', 'Maharashtra']) {
    const res = await fetch(
      `${baseUrl}/api/schemes?level=state&state=${encodeURIComponent(stateName)}`
    );
    const json = (await res.json()) as {
      data: { schemes: Array<{ stateApplicability: string; level: string }> };
    };
    assert.equal(res.status, 200);
    assert.ok(json.data.schemes.length >= 1, `Expected verified state schemes for ${stateName}`);
    assert.ok(
      json.data.schemes.every((s) => s.level === 'state' && s.stateApplicability === stateName)
    );
  }

  // 5. Combined query + category + state + level filtering & empty result check
  const combinedRes = await fetch(
    `${baseUrl}/api/schemes?q=Drip&category=Irrigation&state=${encodeURIComponent('Andhra Pradesh')}&level=state`
  );
  const combinedJson = (await combinedRes.json()) as {
    data: { total: number; schemes: Array<{ id: string }> };
  };
  assert.equal(combinedRes.status, 200);
  assert.equal(combinedJson.data.total, 1);
  assert.equal(combinedJson.data.schemes[0].id, 'ap-apmip');

  const emptyRes = await fetch(`${baseUrl}/api/schemes?q=NonExistentQuantumFarmScheme`);
  const emptyJson = (await emptyRes.json()) as { data: { total: number; schemes: unknown[] } };
  assert.equal(emptyRes.status, 200);
  assert.equal(emptyJson.data.total, 0);
  assert.equal(emptyJson.data.schemes.length, 0);

  // 6. Detail lookup by id and code
  const detailByIdRes = await fetch(`${baseUrl}/api/schemes/ap-annadata-sukhibhava`);
  const detailByIdJson = (await detailByIdRes.json()) as {
    meta: { source: string; disclaimer?: string };
    data: { id: string; code: string; officialSourceUrl: string; benefits: string[] };
  };
  assert.equal(detailByIdRes.status, 200);
  assert.equal(detailByIdJson.data.code, 'AP-ANNADATA');
  assert.equal(detailByIdJson.data.officialSourceUrl, 'https://annadathasukhibhava.ap.gov.in/');
  assert.ok(detailByIdJson.data.benefits.length >= 1);

  const detailByCodeRes = await fetch(`${baseUrl}/api/schemes/AP-APMIP`);
  assert.equal(detailByCodeRes.status, 200);

  // All catalogue official URLs must point to valid HTTPS URLs
  assert.ok(
    VERIFIED_SCHEMES_CATALOGUE.every((s) => s.officialSourceUrl.startsWith('https://'))
  );
});

test('Phase 2E: Scheme service seeds MongoDB idempotently without duplicates and reads directly from MongoDB when connected', async () => {
  const conn = mongoose.connection as unknown as { readyState: number };
  const prevReadyState = conn.readyState;
  const origBulkWrite = Scheme.bulkWrite.bind(Scheme);
  const origFind = Scheme.find.bind(Scheme);
  const origFindOne = Scheme.findOne.bind(Scheme);

  const storedSchemes = new Map<string, Record<string, unknown>>();

  try {
    conn.readyState = 1;

    (Scheme as unknown as { bulkWrite: (ops: unknown[]) => Promise<unknown> }).bulkWrite = async (
      ops
    ) => {
      for (const op of ops as Array<{
        updateOne: { filter: { slugId: string }; update: { $set: Record<string, unknown> } };
      }>) {
        const key = op.updateOne.filter.slugId;
        storedSchemes.set(key, {
          ...op.updateOne.update.$set,
          _id: new mongoose.Types.ObjectId(),
        });
      }
      return { ok: 1 };
    };

    (Scheme as unknown as { find: () => unknown }).find = () => {
      const chain = {
        sort: async () => Array.from(storedSchemes.values()),
      };
      return chain;
    };

    (Scheme as unknown as { findOne: (filter: Record<string, unknown>) => Promise<unknown> }).findOne =
      async (filter) => {
        const orList = (filter.$or as Array<Record<string, unknown>>) ?? [];
        const slugCond = orList.find((c) => typeof c.slugId === 'string');
        if (slugCond) {
          return storedSchemes.get(slugCond.slugId as string) ?? null;
        }
        return null;
      };

    // Call twice to prove idempotent upsert without duplicate entries
    const res1 = await fetch(`${baseUrl}/api/schemes?state=${encodeURIComponent('Telangana')}&level=state`);
    const json1 = (await res1.json()) as {
      meta: { persisted: boolean; source: string };
      data: { total: number; schemes: Array<{ id: string }> };
    };
    assert.equal(res1.status, 200);
    assert.equal(json1.meta.persisted, true);
    assert.ok(json1.meta.source.includes('MongoDB'));
    assert.equal(json1.data.total, 2);
    assert.equal(storedSchemes.size, VERIFIED_SCHEMES_CATALOGUE.length);

    const res2 = await fetch(`${baseUrl}/api/schemes?level=state&state=Odisha`);
    const json2 = (await res2.json()) as {
      meta: { persisted: boolean };
      data: { total: number; schemes: Array<{ id: string }> };
    };
    assert.equal(res2.status, 200);
    assert.equal(json2.meta.persisted, true);
    assert.equal(json2.data.total, 1);
    assert.equal(json2.data.schemes[0].id, 'od-cm-kisan');
    assert.equal(storedSchemes.size, VERIFIED_SCHEMES_CATALOGUE.length);

    // Detail endpoint reads from MongoDB too
    const detailRes = await fetch(`${baseUrl}/api/schemes/ts-rythu-bima`);
    const detailJson = (await detailRes.json()) as {
      meta: { persisted: boolean; source: string };
      data: { id: string; code: string };
    };
    assert.equal(detailRes.status, 200);
    assert.equal(detailJson.meta.persisted, true);
    assert.ok(detailJson.meta.source.includes('MongoDB'));
    assert.equal(detailJson.data.code, 'TS-RYTHU-BIMA');
  } finally {
    conn.readyState = prevReadyState;
    (Scheme as unknown as { bulkWrite: typeof origBulkWrite }).bulkWrite = origBulkWrite;
    (Scheme as unknown as { find: typeof origFind }).find = origFind;
    (Scheme as unknown as { findOne: typeof origFindOne }).findOne = origFindOne;
  }
});

test('Phase 2F: GramUdyam Demo Mode scores budgets accurately, validates locations and monthly units, and surfaces 15% working-capital assumptions', async () => {
  // 1. Low budget (₹12,000): low-cost mushroom unit is within_budget; higher-setup units honestly labeled requires_additional_capital
  const lowBudgetRes = await fetch(`${baseUrl}/api/prosperity/ideas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resources: ['Paddy Straw / Crop Residue', 'Millets / Grains'],
      budgetInr: 12000,
      location: 'Warangal, Telangana',
      locationSource: 'custom_input',
      interests: ['Agricultural Waste Utilization', 'Small-Scale Food Processing'],
      language: 'en',
    }),
  });
  const lowBudgetJson = (await lowBudgetRes.json()) as {
    data: {
      locationUsed: string;
      locationSource: string;
      ideas: Array<{
        id: string;
        estimatedMinimumSetupInr?: number;
        budgetSuitability?: string;
        budgetNote?: string;
      }>;
    };
  };
  assert.equal(lowBudgetRes.status, 200);
  assert.equal(lowBudgetJson.data.locationUsed, 'Warangal, Telangana');
  assert.equal(lowBudgetJson.data.locationSource, 'custom_input');
  assert.equal(lowBudgetJson.data.ideas[0].id, 'demo-idea-mushroom-starter');
  assert.equal(lowBudgetJson.data.ideas[0].budgetSuitability, 'within_budget');
  assert.ok(
    lowBudgetJson.data.ideas
      .slice(1)
      .some((idea) => idea.budgetSuitability === 'requires_additional_capital')
  );

  // 2. Higher budget (₹60,000): millet grading unit (min setup ₹51,750) becomes within_budget
  const highBudgetRes = await fetch(`${baseUrl}/api/prosperity/ideas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resources: ['Millets / Grains', 'Oilseeds / Pulses'],
      budgetInr: 60000,
      location: 'Nizamabad, Telangana',
      interests: ['Small-Scale Food Processing'],
      language: 'en',
    }),
  });
  const highBudgetJson = (await highBudgetRes.json()) as {
    data: {
      ideas: Array<{ id: string; budgetSuitability?: string }>;
    };
  };
  assert.equal(highBudgetRes.status, 200);
  const milletIdea = highBudgetJson.data.ideas.find((i) => i.id === 'demo-idea-millet-cleaning');
  assert.ok(milletIdea);
  assert.equal(milletIdea.budgetSuitability, 'within_budget');

  // 3. Reject empty resources, missing location, and invalid budget cleanly
  for (const invalidPayload of [
    {
      resources: [],
      budgetInr: 25000,
      location: 'Guntur',
      interests: ['Small-Scale Food Processing'],
    },
    {
      resources: ['Millets / Grains'],
      budgetInr: 25000,
      location: '',
      interests: ['Small-Scale Food Processing'],
    },
    {
      resources: ['Millets / Grains'],
      budgetInr: 500,
      location: 'Tenali',
      interests: ['Small-Scale Food Processing'],
    },
  ]) {
    const res = await fetch(`${baseUrl}/api/prosperity/ideas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invalidPayload),
    });
    assert.equal(res.status, 400);
  }

  // 4. Reject <= 0 estimatedMonthlyUnits and verify explicit 15% working-capital transparency
  for (const badUnits of [0, -10]) {
    const badEstRes = await fetch(`${baseUrl}/api/prosperity/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ideaTitle: 'Invalid Units Test',
        setupEquipmentCostInr: 20000,
        workingCapitalBufferInr: 3000,
        monthlyRawMaterialCostInr: 5000,
        monthlyLaborAndUtilityCostInr: 2000,
        monthlyPackagingAndTransportInr: 500,
        estimatedMonthlyUnits: badUnits,
        estimatedSellingPricePerUnitInr: 50,
      }),
    });
    assert.equal(badEstRes.status, 400);
  }

  const directEstimate = calculateProsperityEstimate({
    ideaTitle: 'Vermicompost Unit',
    setupEquipmentCostInr: 20000,
    workingCapitalBufferInr: 3000,
    monthlyRawMaterialCostInr: 4000,
    monthlyLaborAndUtilityCostInr: 3000,
    monthlyPackagingAndTransportInr: 1000,
    estimatedMonthlyUnits: 1000,
    estimatedSellingPricePerUnitInr: 12,
  });
  assert.equal(directEstimate.label, 'ESTIMATE ONLY');
  assert.equal(directEstimate.outputs.estimatedSetupCostInr, 23000);
  assert.equal(directEstimate.outputs.workingCapitalPercentOfSetup, 15);
  assert.ok(directEstimate.assumptions?.some((a) => a.includes('15% of equipment cost')));
  assert.ok(directEstimate.calculationNotes.some((n) => n.includes('15% of equipment')));
});

test('Phase 2F: GramUdyam persists and retrieves ideas, plans, and estimates scoped to farmerId in both Demo Mode and Live MongoDB', async () => {
  // 1. Demo Mode isolation & ordering
  const createFarmer = async (name: string) => {
    const res = await fetch(`${baseUrl}/api/farmers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: name,
        preferredLanguage: 'en',
        village: 'Tenali',
        district: 'Guntur',
        state: 'Andhra Pradesh',
        landAreaAcres: 2,
        crop: 'Paddy',
        soilType: 'Alluvial',
        irrigationMethod: 'Canal / Borewell',
      }),
    });
    const json = (await res.json()) as { data: { id: string } };
    assert.equal(res.status, 201);
    return json.data.id;
  };

  const farmerA = await createFarmer('Prosperity Farmer A');
  const farmerB = await createFarmer('Prosperity Farmer B');

  const ideasARes = await fetch(`${baseUrl}/api/prosperity/ideas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: farmerA,
      resources: ['Paddy Straw / Crop Residue'],
      budgetInr: 15000,
      location: 'Tenali, Guntur, Andhra Pradesh',
      locationSource: 'farmer_profile',
      interests: ['Agricultural Waste Utilization'],
      language: 'en',
    }),
  });
  const ideasAJson = (await ideasARes.json()) as { data: { savedRecordId?: string } };
  assert.equal(ideasARes.status, 200);
  assert.ok(ideasAJson.data.savedRecordId);

  const savePlanRes = await fetch(`${baseUrl}/api/prosperity/recommendations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: farmerA,
      recordType: 'business_plan',
      language: 'en',
      title: 'Farmer A Compost Plan',
      summary: 'Test business plan summary',
      actionItems: ['Step 1', 'Step 2'],
      locationUsed: 'Tenali, Guntur',
      budgetInr: 25000,
    }),
  });
  assert.equal(savePlanRes.status, 201);

  const listARes = await fetch(
    `${baseUrl}/api/prosperity/recommendations/${encodeURIComponent(farmerA)}`
  );
  const listAJson = (await listARes.json()) as {
    data: { total: number; recommendations: Array<{ title: string; farmerId: string }> };
  };
  assert.equal(listARes.status, 200);
  assert.equal(listAJson.data.total, 2);
  assert.equal(listAJson.data.recommendations[0].title, 'Farmer A Compost Plan');
  assert.ok(listAJson.data.recommendations.every((r) => r.farmerId === farmerA));

  // Farmer B isolation
  const listBRes = await fetch(
    `${baseUrl}/api/prosperity/recommendations/${encodeURIComponent(farmerB)}`
  );
  const listBJson = (await listBRes.json()) as {
    data: { total: number; recommendations: unknown[] };
  };
  assert.equal(listBRes.status, 200);
  assert.equal(listBJson.data.total, 0);

  // 2. Live MongoDB Recommendation persistence & retrieval
  const prevDemoMode = env.DEMO_MODE;
  const conn = mongoose.connection as unknown as { readyState: number };
  const prevReadyState = conn.readyState;
  const origFarmerExists = FarmerProfile.exists.bind(FarmerProfile);
  const origRecCreate = Recommendation.create.bind(Recommendation);
  const origRecFind = Recommendation.find.bind(Recommendation);

  const mongoFarmerA = new mongoose.Types.ObjectId();
  const mongoFarmerB = new mongoose.Types.ObjectId();
  const storedRecs: Array<Record<string, unknown>> = [];

  try {
    env.DEMO_MODE = 'auto';
    conn.readyState = 1;

    (FarmerProfile as unknown as { exists: (q: { _id: string }) => Promise<unknown> }).exists =
      async (q) => {
        if (String(q._id) === String(mongoFarmerA) || String(q._id) === String(mongoFarmerB)) {
          return { _id: q._id };
        }
        return null;
      };

    (Recommendation as unknown as { create: (doc: Record<string, unknown>) => Promise<unknown> }).create =
      async (doc) => {
        const now = new Date(Date.now() + storedRecs.length * 1000);
        const created = {
          ...doc,
          _id: new mongoose.Types.ObjectId(),
          createdAt: now,
          updatedAt: now,
        };
        storedRecs.push(created);
        return created;
      };

    (Recommendation as unknown as { find: (filter: { farmerId: string }) => unknown }).find = (
      filter
    ) => {
      let matching = storedRecs.filter((d) => String(d.farmerId) === String(filter.farmerId));
      const chain = {
        sort: () => {
          matching = [...matching].sort(
            (a, b) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime()
          );
          return chain;
        },
        limit: async (n: number) => matching.slice(0, n),
      };
      return chain;
    };

    const mongoEstRes = await fetch(`${baseUrl}/api/prosperity/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmerId: String(mongoFarmerA),
        saveToHistory: true,
        locationUsed: 'Guntur Rural',
        ideaTitle: 'Mongo Chilli Flakes Unit',
        setupEquipmentCostInr: 20000,
        workingCapitalBufferInr: 3000,
        monthlyRawMaterialCostInr: 7000,
        monthlyLaborAndUtilityCostInr: 3000,
        monthlyPackagingAndTransportInr: 1000,
        estimatedMonthlyUnits: 200,
        estimatedSellingPricePerUnitInr: 90,
      }),
    });
    const mongoEstJson = (await mongoEstRes.json()) as {
      meta: { persisted: boolean };
      data: { label: string; outputs: { estimatedMonthlyNetMarginInr: number } };
    };
    assert.equal(mongoEstRes.status, 200);
    assert.equal(mongoEstJson.meta.persisted, true);
    assert.equal(mongoEstJson.data.label, 'ESTIMATE ONLY');
    assert.equal(mongoEstJson.data.outputs.estimatedMonthlyNetMarginInr, 7000);
    assert.equal(storedRecs.length, 1);

    const mongoGetARes = await fetch(
      `${baseUrl}/api/prosperity/recommendations/${String(mongoFarmerA)}`
    );
    const mongoGetAJson = (await mongoGetARes.json()) as {
      meta: { persisted: boolean; source: string };
      data: { total: number; recommendations: Array<{ title: string; recordType: string }> };
    };
    assert.equal(mongoGetARes.status, 200);
    assert.equal(mongoGetAJson.meta.persisted, true);
    assert.equal(mongoGetAJson.data.total, 1);
    assert.equal(mongoGetAJson.data.recommendations[0].recordType, 'cost_estimate');
    assert.ok(mongoGetAJson.data.recommendations[0].title.includes('Mongo Chilli Flakes Unit'));

    // Farmer B isolation & invalid ObjectId validation
    const mongoGetBRes = await fetch(
      `${baseUrl}/api/prosperity/recommendations/${String(mongoFarmerB)}`
    );
    const mongoGetBJson = (await mongoGetBRes.json()) as { data: { total: number } };
    assert.equal(mongoGetBRes.status, 200);
    assert.equal(mongoGetBJson.data.total, 0);

    const badIdRes = await fetch(`${baseUrl}/api/prosperity/recommendations/invalid-object-id`);
    const badIdJson = (await badIdRes.json()) as { error: { code: string } };
    assert.equal(badIdRes.status, 400);
    assert.equal(badIdJson.error.code, 'INVALID_FARMER_ID');
  } finally {
    env.DEMO_MODE = prevDemoMode;
    conn.readyState = prevReadyState;
    (FarmerProfile as unknown as { exists: typeof origFarmerExists }).exists = origFarmerExists;
    (Recommendation as unknown as { create: typeof origRecCreate }).create = origRecCreate;
    (Recommendation as unknown as { find: typeof origRecFind }).find = origRecFind;
  }
});


