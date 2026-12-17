import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import type {
  WeatherDailyForecast,
  WeatherReport,
  WeatherWarning,
} from '../../types';
import type {
  ResolvedCoordinates,
  WeatherLookupInput,
  WeatherProvider,
} from './weatherProvider';

const WMO_WEATHER_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Heavy thunderstorm with hail',
};

function describeWmoCode(code: number): string {
  return WMO_WEATHER_LABELS[code] ?? 'Variable conditions';
}

interface GeocodingResponse {
  results?: Array<{
    name?: string;
    admin1?: string;
    admin2?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
  }>;
}

interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
  };
}

async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new AppError(
        `Weather provider returned HTTP ${response.status}.`,
        502,
        'WEATHER_UPSTREAM_ERROR'
      );
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError('Weather service request timed out.', 504, 'WEATHER_TIMEOUT');
    }
    const msg = error instanceof Error ? error.message : 'Network error';
    throw new AppError(`Failed to reach Open-Meteo: ${msg}`, 502, 'WEATHER_NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function buildWarnings(daily: WeatherDailyForecast[]): WeatherWarning[] {
  const warnings: WeatherWarning[] = [];

  for (const day of daily.slice(0, 3)) {
    if (day.precipitationSumMm >= 35 || day.precipitationProbabilityMaxPercent >= 75) {
      warnings.push({
        severity: 'warning',
        title: 'Heavy / High-Probability Rain Expected',
        detail: `${day.date}: ${day.precipitationSumMm} mm expected (${day.precipitationProbabilityMaxPercent}% probability). Avoid spraying and inspect field drainage.`,
        date: day.date,
      });
    }
    if (day.tempMaxC >= 40) {
      warnings.push({
        severity: 'warning',
        title: 'High Heat Advisory',
        detail: `${day.date}: Peak temperature around ${day.tempMaxC}°C. Monitor crop heat stress and irrigate during cooler morning/evening hours.`,
        date: day.date,
      });
    }
    if (day.windSpeedMaxKmh >= 20) {
      warnings.push({
        severity: 'advisory',
        title: 'High Wind Caution',
        detail: `${day.date}: Max wind ${day.windSpeedMaxKmh} km/h. Avoid foliar spraying during windy hours to prevent drift.`,
        date: day.date,
      });
    }
  }

  return warnings;
}

export class OpenMeteoWeatherProvider implements WeatherProvider {
  public readonly id = 'open-meteo';
  public readonly displayName = 'Open-Meteo Weather & Geocoding API';

  isAvailable(): boolean {
    return Boolean(env.OPEN_METEO_BASE_URL.trim());
  }

  private async geocodeLocation(input: WeatherLookupInput): Promise<ResolvedCoordinates> {
    const rawCandidates: Array<string | undefined> = [];
    if (input.locationQuery?.trim()) {
      rawCandidates.push(input.locationQuery.trim());
    }
    const structuredFull = [input.village, input.district, input.state]
      .map((s) => s?.trim())
      .filter(Boolean)
      .join(', ');
    if (structuredFull) {
      rawCandidates.push(structuredFull);
    }
    // Only try district-level fallback when structured district/state context exists
    // (e.g. small rural villages from a farmer profile), never on standalone explicit searches.
    if (input.district?.trim() || input.state?.trim()) {
      const districtState = [input.district?.trim(), input.state?.trim()]
        .filter(Boolean)
        .join(', ');
      if (districtState) rawCandidates.push(districtState);
      if (input.district?.trim()) rawCandidates.push(input.district.trim());
    }

    const candidates = Array.from(
      new Set(rawCandidates.filter((q): q is string => Boolean(q)))
    );

    if (candidates.length === 0) {
      throw new AppError(
        'Coordinates or a village/district location name is required to fetch weather.',
        400,
        'WEATHER_LOCATION_REQUIRED'
      );
    }

    for (const candidate of candidates) {
      // Open-Meteo Geocoding searches best on primary place name tokens
      const parts = candidate
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const primaryToken = parts[0] || candidate;
      const hintTokens = [
        ...parts.slice(1),
        input.state?.trim(),
        input.district?.trim(),
      ]
        .filter((h): h is string => Boolean(h))
        .map((h) => h.toLowerCase());

      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        primaryToken
      )}&count=8&language=en&format=json`;

      const geo = await fetchJson<GeocodingResponse>(url);
      const results = geo.results ?? [];
      if (results.length === 0) continue;

      const scoreMatch = (r: NonNullable<GeocodingResponse['results']>[number]): number => {
        const haystack = [r.name, r.admin2, r.admin1]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const hintHits = hintTokens.filter((hint) => haystack.includes(hint)).length;
        const indiaBonus = r.country_code === 'IN' ? 100 : 0;
        return indiaBonus + hintHits * 10;
      };

      const bestMatch = [...results].sort((a, b) => scoreMatch(b) - scoreMatch(a))[0];

      if (bestMatch) {
        const label = [bestMatch.name, bestMatch.admin2, bestMatch.admin1]
          .filter(Boolean)
          .join(', ');
        return {
          latitude: bestMatch.latitude,
          longitude: bestMatch.longitude,
          locationLabel: label || candidate,
          geocodingProvider: 'Open-Meteo Geocoding API',
        };
      }
    }

    throw new AppError(
      `Could not resolve coordinates for location "${candidates[0]}". Please check the spelling or enter a nearby town or district.`,
      404,
      'LOCATION_NOT_FOUND'
    );
  }

  async fetchForecast(input: WeatherLookupInput): Promise<WeatherReport> {
    let resolved: ResolvedCoordinates;

    if (input.latitude !== undefined && input.longitude !== undefined) {
      resolved = {
        latitude: input.latitude,
        longitude: input.longitude,
        locationLabel:
          input.locationQuery?.trim() ||
          [input.district, input.state].filter(Boolean).join(', ') ||
          `GPS (${input.latitude.toFixed(4)}, ${input.longitude.toFixed(4)})`,
      };
    } else {
      resolved = await this.geocodeLocation(input);
    }

    const baseUrl = env.OPEN_METEO_BASE_URL.replace(/\/$/, '');
    const forecastUrl =
      `${baseUrl}/forecast?latitude=${resolved.latitude}&longitude=${resolved.longitude}` +
      '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
      '&timezone=auto&forecast_days=7';

    const raw = await fetchJson<OpenMeteoForecastResponse>(forecastUrl);
    if (!raw.current || !raw.daily || raw.daily.time.length === 0) {
      throw new AppError(
        'Open-Meteo returned an incomplete forecast payload.',
        502,
        'WEATHER_INCOMPLETE_DATA'
      );
    }

    const daily: WeatherDailyForecast[] = raw.daily.time.map((date, idx) => {
      const code = raw.daily?.weather_code[idx] ?? 0;
      return {
        date,
        weatherCode: code,
        conditionLabel: describeWmoCode(code),
        tempMinC: raw.daily?.temperature_2m_min[idx] ?? 0,
        tempMaxC: raw.daily?.temperature_2m_max[idx] ?? 0,
        precipitationSumMm: raw.daily?.precipitation_sum[idx] ?? 0,
        precipitationProbabilityMaxPercent: raw.daily?.precipitation_probability_max[idx] ?? 0,
        windSpeedMaxKmh: raw.daily?.wind_speed_10m_max[idx] ?? 0,
      };
    });

    return {
      provider: this.displayName,
      ...(resolved.geocodingProvider ? { geocodingProvider: resolved.geocodingProvider } : {}),
      locationLabel: resolved.locationLabel,
      coordinates: {
        latitude: raw.latitude,
        longitude: raw.longitude,
      },
      timezone: raw.timezone || 'Asia/Kolkata',
      forecastPeriod: {
        startDate: daily[0].date,
        endDate: daily[daily.length - 1].date,
        days: daily.length,
      },
      lastUpdatedAt: new Date().toISOString(),
      current: {
        temperatureC: raw.current.temperature_2m,
        humidityPercent: raw.current.relative_humidity_2m,
        precipitationMm: raw.current.precipitation,
        windSpeedKmh: raw.current.wind_speed_10m,
        windDirectionDeg: raw.current.wind_direction_10m,
        weatherCode: raw.current.weather_code,
        conditionLabel: describeWmoCode(raw.current.weather_code),
        observedAt: raw.current.time,
      },
      daily,
      warnings: buildWarnings(daily),
    };
  }
}
