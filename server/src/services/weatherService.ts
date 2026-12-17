import crypto from 'crypto';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { WeatherCache } from '../models';
import { ImdWeatherProvider } from '../providers/weather/imdPlaceholderProvider';
import { OpenMeteoWeatherProvider } from '../providers/weather/openMeteoProvider';
import type { WeatherLookupInput, WeatherProvider } from '../providers/weather/weatherProvider';
import type { DataMode, WeatherReport } from '../types';
import { isValidLocationText } from '../validators/weatherWaterValidators';
import { getFarmerProfileById } from './farmerService';

const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const memoryCache = new Map<string, { report: WeatherReport; expiresAt: number }>();

export type WeatherLocationSource =
  | 'explicit_coordinates'
  | 'explicit_location'
  | 'farmer_coordinates'
  | 'farmer_profile'
  | 'demo_default';

const weatherProviders: WeatherProvider[] = [
  new OpenMeteoWeatherProvider(),
  new ImdWeatherProvider(),
];

function getActiveWeatherProvider(preferredProvider?: string): WeatherProvider {
  if (preferredProvider === 'imd') {
    const imd = weatherProviders.find((p) => p.id === 'imd');
    if (imd && imd.isAvailable()) return imd;
  }
  const openMeteo = weatherProviders.find((p) => p.id === 'open-meteo');
  if (!openMeteo || !openMeteo.isAvailable()) {
    throw new AppError('No weather provider is available.', 503, 'WEATHER_PROVIDER_UNAVAILABLE');
  }
  return openMeteo;
}

function normalizeCacheToken(value?: string): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildLocationKey(input: WeatherLookupInput, providerId = 'open-meteo'): string {
  const normalizedProvider = normalizeCacheToken(providerId) || 'open-meteo';
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return `${normalizedProvider}:coords:${input.latitude.toFixed(4)},${input.longitude.toFixed(4)}`;
  }

  const rawParts = [
    `q=${normalizeCacheToken(input.locationQuery)}`,
    `v=${normalizeCacheToken(input.village)}`,
    `d=${normalizeCacheToken(input.district)}`,
    `s=${normalizeCacheToken(input.state)}`,
  ].join('|');

  if (rawParts === 'q=|v=|d=|s=') {
    return '';
  }

  const fullKey = `${normalizedProvider}:loc:${rawParts}`;
  if (fullKey.length <= 160) {
    return fullKey;
  }
  const digest = crypto.createHash('sha256').update(fullKey).digest('hex').slice(0, 24);
  return `${normalizedProvider}:loc:${digest}`;
}

export function clearWeatherMemoryCache(): void {
  memoryCache.clear();
}

export function buildDemoSampleWeather(
  locationLabel: string,
  coordinates?: { latitude: number; longitude: number }
): WeatherReport {
  const today = new Date();
  const daily = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(today.getTime() + idx * 86400000);
    const date = d.toISOString().slice(0, 10);
    return {
      date,
      weatherCode: idx === 1 ? 61 : 2,
      conditionLabel: idx === 1 ? '[DEMO] Slight rain' : '[DEMO] Partly cloudy',
      tempMinC: 23 + (idx % 2),
      tempMaxC: 33 + (idx % 3),
      precipitationSumMm: idx === 1 ? 14.5 : 0.8,
      precipitationProbabilityMaxPercent: idx === 1 ? 70 : 20,
      windSpeedMaxKmh: 12 + idx,
    };
  });

  const resolvedCoordinates = coordinates ?? { latitude: 16.3067, longitude: 80.4365 };
  const cleanLabel = locationLabel.trim();
  const formattedLabel = cleanLabel
    ? coordinates && cleanLabel === 'Current GPS Location'
      ? `[DEMO DATA] Current GPS Location (${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)})`
      : `[DEMO DATA] ${cleanLabel}`
    : coordinates
      ? `[DEMO DATA] GPS (${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)})`
      : '[DEMO DATA] Sample District, India';

  return {
    provider: 'Demo Sample Weather Dataset (Not Live)',
    locationLabel: formattedLabel,
    coordinates: resolvedCoordinates,
    timezone: 'Asia/Kolkata',
    forecastPeriod: {
      startDate: daily[0].date,
      endDate: daily[daily.length - 1].date,
      days: 7,
    },
    lastUpdatedAt: new Date().toISOString(),
    current: {
      temperatureC: 31.5,
      humidityPercent: 62,
      precipitationMm: 0,
      windSpeedKmh: 11.4,
      windDirectionDeg: 140,
      weatherCode: 2,
      conditionLabel: '[DEMO] Partly cloudy',
      observedAt: new Date().toISOString(),
    },
    daily,
    warnings: [
      {
        severity: 'advisory',
        title: '[DEMO DATA] Sample Rain Advisory',
        detail: `Sample forecast shows rain on ${daily[1].date}. Connect live Open-Meteo mode for real field conditions.`,
        date: daily[1].date,
      },
    ],
    isDemoData: true,
  };
}

export interface WeatherServiceQuery {
  farmerId?: string;
  latitude?: number;
  longitude?: number;
  location?: string;
  village?: string;
  district?: string;
  state?: string;
  locationMode?: 'profile' | 'custom';
  provider?: string;
  forceDemo?: boolean;
}

function validateExplicitTextFields(query: WeatherServiceQuery): void {
  const fields: Array<[string, string | undefined]> = [
    ['Location', query.location],
    ['Village', query.village],
    ['District', query.district],
    ['State', query.state],
  ];
  for (const [label, value] of fields) {
    if (value !== undefined && !isValidLocationText(value)) {
      throw new AppError(
        `${label} must be at least 2 characters and contain valid place-name letters.`,
        400,
        'INVALID_LOCATION'
      );
    }
  }
  if (
    (query.latitude !== undefined && query.longitude === undefined) ||
    (query.latitude === undefined && query.longitude !== undefined)
  ) {
    throw new AppError(
      'Both latitude and longitude must be provided together.',
      400,
      'INVALID_LOCATION'
    );
  }
}

export async function getWeatherForecast(query: WeatherServiceQuery): Promise<{
  data: WeatherReport;
  mode: DataMode;
  source: string;
  persisted: boolean;
  locationSource: WeatherLocationSource;
  disclaimer?: string;
}> {
  validateExplicitTextFields(query);

  const explicitLocation = query.location?.trim() || undefined;
  const explicitVillage = query.village?.trim() || undefined;
  const explicitDistrict = query.district?.trim() || undefined;
  const explicitState = query.state?.trim() || undefined;
  const hasExplicitCoords = query.latitude !== undefined && query.longitude !== undefined;
  const hasExplicitText = Boolean(
    explicitLocation || explicitVillage || explicitDistrict || explicitState
  );

  let lookup: WeatherLookupInput | null = null;
  let locationSource: WeatherLocationSource = 'demo_default';

  if (hasExplicitCoords) {
    lookup = {
      latitude: query.latitude,
      longitude: query.longitude,
      locationQuery: explicitLocation,
      village: explicitVillage,
      district: explicitDistrict,
      state: explicitState,
    };
    locationSource = 'explicit_coordinates';
  } else if (hasExplicitText && query.locationMode !== 'profile') {
    lookup = {
      locationQuery:
        explicitLocation ||
        [explicitVillage, explicitDistrict, explicitState].filter(Boolean).join(', '),
      village: explicitVillage,
      district: explicitDistrict,
      state: explicitState,
    };
    locationSource = 'explicit_location';
  } else {
    if (query.farmerId) {
      try {
        const profileRes = await getFarmerProfileById(query.farmerId);
        const profile = profileRes.data;
        const profileText = [profile.village, profile.district, profile.state]
          .filter(Boolean)
          .join(', ');

        if (profile.coordinates) {
          lookup = {
            latitude: profile.coordinates.latitude,
            longitude: profile.coordinates.longitude,
            locationQuery: profileText || undefined,
            village: profile.village || undefined,
            district: profile.district || undefined,
            state: profile.state || undefined,
          };
          locationSource = 'farmer_coordinates';
        } else if (profileText) {
          lookup = {
            locationQuery: profileText,
            village: profile.village || undefined,
            district: profile.district || undefined,
            state: profile.state || undefined,
          };
          locationSource = 'farmer_profile';
        }
      } catch {
        // Fall back to explicit profile text if provided alongside a stale Demo Mode farmerId
      }
    }

    if (!lookup && hasExplicitText) {
      lookup = {
        locationQuery:
          explicitLocation ||
          [explicitVillage, explicitDistrict, explicitState].filter(Boolean).join(', '),
        village: explicitVillage,
        district: explicitDistrict,
        state: explicitState,
      };
      locationSource = 'farmer_profile';
    }
  }

  if (!lookup) {
    if (query.forceDemo) {
      lookup = { locationQuery: 'Sample District' };
      locationSource = 'demo_default';
    } else {
      throw new AppError(
        'Please provide a village, district, state, GPS coordinates, or a saved farm location.',
        400,
        'WEATHER_LOCATION_REQUIRED'
      );
    }
  }

  if (env.DEMO_MODE === 'true' || query.forceDemo) {
    const coords =
      lookup.latitude !== undefined && lookup.longitude !== undefined
        ? { latitude: lookup.latitude, longitude: lookup.longitude }
        : undefined;
    const label =
      lookup.locationQuery ||
      [lookup.village, lookup.district, lookup.state].filter(Boolean).join(', ') ||
      (coords ? `GPS (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})` : 'Sample District');
    const sample = buildDemoSampleWeather(label, coords);
    return {
      data: sample,
      mode: 'demo',
      source: sample.provider,
      persisted: false,
      locationSource,
      disclaimer:
        'DEMO DATA: Displaying sample weather forecast because DEMO_MODE is active. Do not use sample weather for actual field spraying or irrigation decisions.',
    };
  }

  const provider = getActiveWeatherProvider(query.provider);
  const cacheKey = buildLocationKey(lookup, provider.id);
  const now = new Date();
  const dbConnected = getDatabaseStatus().connected;

  if (cacheKey) {
    if (dbConnected) {
      const cached = await WeatherCache.findOne({
        locationKey: cacheKey,
        expiresAt: { $gt: now },
      }).lean();
      if (cached && cached.forecast) {
        const cachedReport = cached.forecast as unknown as WeatherReport;
        return {
          data: cachedReport,
          mode: 'live',
          source: `${cachedReport.provider} (Cached)`,
          persisted: true,
          locationSource,
        };
      }
    } else {
      const mem = memoryCache.get(cacheKey);
      if (mem && mem.expiresAt > Date.now()) {
        return {
          data: mem.report,
          mode: 'live',
          source: `${mem.report.provider} (Cached)`,
          persisted: false,
          locationSource,
        };
      }
    }
  }

  const report = await provider.fetchForecast(lookup);

  const fallbackCoordsKey = buildLocationKey(
    {
      latitude: report.coordinates.latitude,
      longitude: report.coordinates.longitude,
    },
    provider.id
  );
  const finalCacheKey = cacheKey || fallbackCoordsKey;

  if (dbConnected && finalCacheKey) {
    await WeatherCache.findOneAndUpdate(
      { locationKey: finalCacheKey },
      {
        locationKey: finalCacheKey,
        district: lookup.district,
        state: lookup.state,
        latitude: report.coordinates.latitude,
        longitude: report.coordinates.longitude,
        provider: report.provider,
        forecast: report,
        fetchedAt: now,
        expiresAt: new Date(Date.now() + WEATHER_CACHE_TTL_MS),
      },
      { upsert: true, new: true }
    );
  } else if (finalCacheKey) {
    memoryCache.set(finalCacheKey, {
      report,
      expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
    });
  }

  return {
    data: report,
    mode: 'live',
    source: report.provider,
    persisted: dbConnected,
    locationSource,
  };
}
