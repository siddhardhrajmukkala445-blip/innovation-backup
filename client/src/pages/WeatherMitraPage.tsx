import {
  AlertTriangle,
  Calendar,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  Navigation,
  RefreshCw,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  ErrorState,
  ModulePageShell,
  SafetyDisclaimer,
} from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useLanguage';
import { ApiClientError } from '../services/api';
import {
  fetchWeatherForecast,
  type WeatherQueryParams,
} from '../services/weatherWaterService';
import type { DataMode, WeatherReport } from '../types';

function isValidLocationQuery(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= 2 &&
    /\p{L}/u.test(trimmed) &&
    !/[<>{}[\]$;]/.test(trimmed)
  );
}

export function WeatherMitraPage() {
  const t = useTranslation();
  const { farmerProfile } = useApp();

  const defaultLocation = [farmerProfile.village, farmerProfile.district, farmerProfile.state]
    .filter(Boolean)
    .join(', ');

  const [locationQuery, setLocationQuery] = useState(defaultLocation);
  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [weatherMode, setWeatherMode] = useState<DataMode>('live');
  const [locationSourceLabel, setLocationSourceLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastParams, setLastParams] = useState<WeatherQueryParams | null>(null);

  const hasCustomInteractionRef = useRef(false);
  const hasEditedInputRef = useRef(false);
  const autoLoadedProfileKeyRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadWeather = useCallback(async (params: WeatherQueryParams, sourceLabel: string) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    setLastParams(params);
    setLocationSourceLabel(sourceLabel);
    try {
      const res = await fetchWeatherForecast(params);
      if (seq !== requestSeqRef.current) return;
      setWeather(res.data);
      setWeatherMode(res.meta.mode);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setWeather(null);
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Failed to fetch weather forecast. Please try again.';
      setError(message);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!defaultLocation) {
      if (!farmerProfile.id && !hasCustomInteractionRef.current && !hasEditedInputRef.current) {
        autoLoadedProfileKeyRef.current = null;
        setLocationQuery('');
      }
      return;
    }

    if (hasCustomInteractionRef.current || hasEditedInputRef.current) {
      return;
    }

    setLocationQuery(defaultLocation);
    const profileKey = `${farmerProfile.id ?? 'local'}:${defaultLocation}`;
    if (autoLoadedProfileKeyRef.current === profileKey) {
      return;
    }
    autoLoadedProfileKeyRef.current = profileKey;

    void loadWeather(
      {
        location: defaultLocation,
        village: farmerProfile.village || undefined,
        district: farmerProfile.district || undefined,
        state: farmerProfile.state || undefined,
        farmerId: farmerProfile.id,
        locationMode: 'profile',
      },
      'Saved Farm Profile'
    );
  }, [
    defaultLocation,
    farmerProfile.district,
    farmerProfile.id,
    farmerProfile.state,
    farmerProfile.village,
    loadWeather,
  ]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = locationQuery.trim();
    if (!trimmed) {
      hasCustomInteractionRef.current = true;
      setWeather(null);
      setError('Please enter a village, district, or state name, or tap Use GPS.');
      return;
    }
    hasCustomInteractionRef.current = true;
    if (!isValidLocationQuery(trimmed)) {
      setWeather(null);
      setError(
        'Please enter a valid village, district, or state name (at least 2 letters), or tap Use GPS.'
      );
      return;
    }
    void loadWeather(
      { location: trimmed, locationMode: 'custom' },
      'Custom Location Search'
    );
  };

  const handleUseSavedLocation = () => {
    if (!defaultLocation) return;
    hasCustomInteractionRef.current = false;
    hasEditedInputRef.current = false;
    setLocationQuery(defaultLocation);
    autoLoadedProfileKeyRef.current = `${farmerProfile.id ?? 'local'}:${defaultLocation}`;
    void loadWeather(
      {
        location: defaultLocation,
        village: farmerProfile.village || undefined,
        district: farmerProfile.district || undefined,
        state: farmerProfile.state || undefined,
        farmerId: farmerProfile.id,
        locationMode: 'profile',
      },
      'Saved Farm Profile'
    );
  };

  const handleUseGps = () => {
    hasCustomInteractionRef.current = true;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setWeather(null);
      setError('GPS location is not supported in this browser. Enter your village or district.');
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void loadWeather(
          {
            latitude: Number(pos.coords.latitude.toFixed(4)),
            longitude: Number(pos.coords.longitude.toFixed(4)),
            location: 'Current GPS Location',
            locationMode: 'custom',
          },
          'GPS Coordinates'
        );
      },
      () => {
        setLoading(false);
        setWeather(null);
        setError('Location permission denied. Please enter your village or district manually.');
      },
      { timeout: 10000 }
    );
  };

  const handleDemoPreview = () => {
    hasCustomInteractionRef.current = true;
    const trimmed = locationQuery.trim();
    if (trimmed && !isValidLocationQuery(trimmed)) {
      setWeather(null);
      setError(
        'Please enter a valid village, district, or state name (at least 2 letters), or leave blank for Demo Preview.'
      );
      return;
    }
    void loadWeather(
      {
        location: trimmed || 'Sample District',
        locationMode: 'custom',
        demo: true,
      },
      'Demo Preview'
    );
  };

  return (
    <ModulePageShell
      moduleId="weather-mitra"
      badgeVariant={weather ? (weatherMode === 'demo' ? 'demo' : 'live') : 'neutral'}
      badgeText={
        weather
          ? weatherMode === 'demo'
            ? t.status.demoMode
            : t.status.liveMode
          : t.common.noDataYet
      }
    >
      {weatherMode === 'demo' && weather ? (
        <SafetyDisclaimer
          message="DEMO DATA: Showing sample weather forecast. Connect live Open-Meteo mode for actual local weather."
          variant="warning"
        />
      ) : null}

      {/* Location Search & GPS */}
      <Card className="space-y-2.5">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-700"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Village, district, or state"
              value={locationQuery}
              onChange={(e) => {
                hasEditedInputRef.current = true;
                setLocationQuery(e.target.value);
              }}
              placeholder="Enter village, district, or state (e.g., Guntur, Andhra Pradesh)"
              className="min-h-[48px] w-full rounded-xl border border-agri-200 pl-10 pr-4 text-base focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
            />
          </div>
          <Button type="submit" size="lg" disabled={!locationQuery.trim() || loading}>
            <CloudSun className="h-4 w-4" aria-hidden="true" />
            <span>Check Weather</span>
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={handleUseGps} disabled={loading}>
            <Navigation className="h-4 w-4" aria-hidden="true" />
            <span>Use GPS</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={loading}
            onClick={handleDemoPreview}
          >
            Demo Preview
          </Button>
        </form>
        {defaultLocation &&
        (locationQuery.trim().toLowerCase() !== defaultLocation.toLowerCase() ||
          locationSourceLabel === 'GPS Coordinates') ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Saved farm location: {defaultLocation}</span>
            <button
              type="button"
              onClick={handleUseSavedLocation}
              className="font-semibold text-agri-700 hover:underline"
            >
              Use saved farm location
            </button>
          </div>
        ) : null}
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Weather Data Unavailable"
          message={error}
          onRetry={
            lastParams
              ? () => void loadWeather(lastParams, locationSourceLabel || 'Retry Lookup')
              : undefined
          }
        />
      ) : !weather ? (
        <EmptyState
          title="Enter your village or district"
          description="Search your village or district above, or tap Use GPS to view current weather and 7-day forecasts from Open-Meteo."
        />
      ) : (
        <div className="space-y-6">
          {/* Provenance & Metadata Strip */}
          <Card className="bg-agri-50/70">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-agri-950">
                    Location: {weather.locationLabel} ({weather.coordinates.latitude.toFixed(4)},{' '}
                    {weather.coordinates.longitude.toFixed(4)})
                  </p>
                  {locationSourceLabel ? <Badge variant="neutral">{locationSourceLabel}</Badge> : null}
                </div>
                <p className="text-slate-700">
                  <strong>Provider:</strong> {weather.provider}
                  {weather.geocodingProvider ? ` · Geocoded via ${weather.geocodingProvider}` : ''}
                </p>
              </div>
              <div className="space-y-1 text-left sm:text-right">
                <p className="inline-flex items-center gap-1 font-semibold text-agri-900">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Forecast Period: {weather.forecastPeriod.startDate} to{' '}
                  {weather.forecastPeriod.endDate} ({weather.forecastPeriod.days} days)
                </p>
                <p className="text-slate-600">
                  <strong>Last Updated:</strong>{' '}
                  {new Date(weather.lastUpdatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </Card>

          {/* Weather Warnings */}
          {weather.warnings.length > 0 ? (
            <div className="space-y-2.5">
              {weather.warnings.map((warn, idx) => (
                <div
                  key={`${warn.title}-${idx}`}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                    warn.severity === 'warning'
                      ? 'border-red-200 bg-red-50 text-red-950'
                      : 'border-amber-300 bg-amber-50 text-amber-950'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold">{warn.title}</p>
                    <p className="mt-0.5 text-xs">{warn.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Current Weather Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <div className="flex items-center justify-between">
                <Thermometer className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <Badge variant={weatherMode === 'demo' ? 'demo' : 'live'}>
                  {weather.current.conditionLabel}
                </Badge>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">Current Temperature</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {weather.current.temperatureC}°C
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <Droplets className="h-5 w-5 text-sky-600" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-500">Humidity</span>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">Relative Humidity</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {weather.current.humidityPercent}%
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <CloudRain className="h-5 w-5 text-sky-700" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-500">Current Rain</span>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">Precipitation</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {weather.current.precipitationMm} mm
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <Wind className="h-5 w-5 text-agri-700" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  {weather.current.windDirectionDeg}°
                </span>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">Wind Speed</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {weather.current.windSpeedKmh} km/h
              </p>
            </Card>
          </div>

          {/* 7-Day Daily Forecasts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-agri-950">7-Day Daily Forecast</h2>
              {lastParams ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void loadWeather(lastParams, locationSourceLabel || 'Refreshed Lookup')
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Refresh</span>
                </Button>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {weather.daily.map((day) => (
                <Card key={day.date} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-agri-950">{day.date}</span>
                    <Badge
                      variant={
                        day.precipitationProbabilityMaxPercent >= 60 ? 'warning' : 'neutral'
                      }
                    >
                      {day.precipitationProbabilityMaxPercent}% rain
                    </Badge>
                  </div>
                  <p className="text-xs font-medium text-slate-600">{day.conditionLabel}</p>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-bold text-slate-900">
                      {day.tempMinC}°C – {day.tempMaxC}°C
                    </span>
                    <span className="text-sky-700 font-semibold">{day.precipitationSumMm} mm</span>
                  </div>
                  <p className="text-[11px] text-slate-500">Max Wind: {day.windSpeedMaxKmh} km/h</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </ModulePageShell>
  );
}
