import {
  CheckCircle2,
  CloudSun,
  Droplets,
  HelpCircle,
  Info,
  Sprout,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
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
import { useLanguage } from '../hooks/useLanguage';
import { ApiClientError } from '../services/api';
import { requestWaterAdvice } from '../services/weatherWaterService';
import type {
  DataMode,
  IrrigationAdviceResult,
  IrrigationMethod,
  SoilType,
} from '../types';

const CROP_STAGES = [
  'Sowing / Nursery',
  'Vegetative',
  'Flowering',
  'Grain / Pod Filling',
  'Maturity',
];
const SOIL_OPTIONS: SoilType[] = [
  'Red Soil',
  'Black Cotton',
  'Alluvial',
  'Loamy',
  'Sandy',
  'Clay',
];
const IRRIGATION_OPTIONS: IrrigationMethod[] = [
  'Drip Irrigation',
  'Sprinkler',
  'Canal / Borewell',
  'Rainfed',
  'Flood / Furrow',
];

function isValidLocationText(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= 2 &&
    /\p{L}/u.test(trimmed) &&
    !/[<>{}[\]$;]/.test(trimmed)
  );
}

const LOCATION_SOURCE_LABELS: Record<
  NonNullable<IrrigationAdviceResult['weatherUsed']['locationSource']>,
  string
> = {
  explicit_location: 'Custom Location',
  explicit_coordinates: 'GPS Coordinates',
  farmer_coordinates: 'Saved Farm Coordinates',
  farmer_profile: 'Saved Farm Location',
};

export function JalAdvisorPage() {
  const { language, t } = useLanguage();
  const { farmerProfile, addRecommendation } = useApp();

  const savedFarmLocation = [farmerProfile.village, farmerProfile.district, farmerProfile.state]
    .filter(Boolean)
    .join(', ');

  const [crop, setCrop] = useState(farmerProfile.mainCrop || 'Paddy');
  const [stage, setStage] = useState(farmerProfile.cropStage || CROP_STAGES[1]);
  const [soil, setSoil] = useState<SoilType>(farmerProfile.soilType);
  const [method, setMethod] = useState<IrrigationMethod>(farmerProfile.irrigationMethod);
  const [soilMoistureInput, setSoilMoistureInput] = useState('');
  const [waterScarcity, setWaterScarcity] = useState(false);
  const [locationInput, setLocationInput] = useState(savedFarmLocation);

  const [advice, setAdvice] = useState<IrrigationAdviceResult | null>(null);
  const [adviceMode, setAdviceMode] = useState<DataMode>('live');
  const [adviceSource, setAdviceSource] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editedFieldsRef = useRef({
    crop: false,
    stage: false,
    soil: false,
    method: false,
    location: false,
  });

  useEffect(() => {
    if (!editedFieldsRef.current.crop && farmerProfile.mainCrop) {
      setCrop(farmerProfile.mainCrop);
    }
    if (!editedFieldsRef.current.stage && farmerProfile.cropStage) {
      setStage(farmerProfile.cropStage);
    }
    if (!editedFieldsRef.current.soil) {
      setSoil(farmerProfile.soilType);
    }
    if (!editedFieldsRef.current.method) {
      setMethod(farmerProfile.irrigationMethod);
    }
    if (!editedFieldsRef.current.location) {
      setLocationInput(savedFarmLocation);
    }
  }, [
    farmerProfile.cropStage,
    farmerProfile.irrigationMethod,
    farmerProfile.mainCrop,
    farmerProfile.soilType,
    savedFarmLocation,
  ]);

  const trimmedLocation = locationInput.trim();
  const isUsingCustomLocation = Boolean(
    trimmedLocation && trimmedLocation.toLowerCase() !== savedFarmLocation.toLowerCase()
  );

  const fetchAdvice = async () => {
    setLoading(true);
    setError(null);

    const parsedMoisture = soilMoistureInput.trim() ? Number(soilMoistureInput) : undefined;
    if (
      parsedMoisture !== undefined &&
      (!Number.isFinite(parsedMoisture) || parsedMoisture < 0 || parsedMoisture > 100)
    ) {
      setLoading(false);
      setAdvice(null);
      setError('Soil moisture percentage must be between 0 and 100, or left blank.');
      return;
    }

    if (trimmedLocation && !isValidLocationText(trimmedLocation)) {
      setLoading(false);
      setAdvice(null);
      setError(
        'Please enter a valid village, district, or state name (at least 2 letters), or leave blank.'
      );
      return;
    }

    try {
      const payload = isUsingCustomLocation
        ? {
            ...(farmerProfile.id ? { farmerId: farmerProfile.id } : {}),
            crop: crop.trim(),
            cropStage: stage,
            soilType: soil,
            irrigationMethod: method,
            ...(parsedMoisture !== undefined ? { soilMoisturePercent: parsedMoisture } : {}),
            waterScarcity,
            location: trimmedLocation,
            locationMode: 'custom' as const,
            language,
          }
        : {
            ...(farmerProfile.id ? { farmerId: farmerProfile.id } : {}),
            crop: crop.trim(),
            cropStage: stage,
            soilType: soil,
            irrigationMethod: method,
            ...(parsedMoisture !== undefined ? { soilMoisturePercent: parsedMoisture } : {}),
            waterScarcity,
            ...(trimmedLocation ? { location: trimmedLocation } : {}),
            ...(trimmedLocation && farmerProfile.village
              ? { village: farmerProfile.village }
              : {}),
            ...(trimmedLocation && farmerProfile.district
              ? { district: farmerProfile.district }
              : {}),
            ...(trimmedLocation && farmerProfile.state ? { state: farmerProfile.state } : {}),
            ...(trimmedLocation || farmerProfile.id ? { locationMode: 'profile' as const } : {}),
            language,
          };

      const res = await requestWaterAdvice(payload);

      setAdvice(res.data);
      setAdviceMode(res.meta.mode);
      setAdviceSource(res.meta.source);

      addRecommendation({
        id: res.data.id,
        moduleId: 'jal-advisor',
        title: res.data.headline,
        summary: res.data.summary,
        tag: res.meta.mode === 'demo' ? t.status.demoMode : 'JalAdvisor',
        isSample: res.meta.mode === 'demo',
      });
    } catch (err) {
      setAdvice(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to generate irrigation advice. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void fetchAdvice();
  };

  return (
    <ModulePageShell
      moduleId="jal-advisor"
      badgeVariant={advice ? (adviceMode === 'demo' ? 'demo' : 'live') : 'neutral'}
      badgeText={
        advice
          ? adviceMode === 'demo'
            ? t.status.demoMode
            : 'Transparent Engine'
          : 'Ready'
      }
    >
      <SafetyDisclaimer
        message="JalAdvisor never invents soil moisture readings, never calculates unvalidated water volumes, and never claims unverified water savings percentages."
        variant="info"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-agri-100 pb-3">
              <Droplets className="h-5 w-5 text-sky-600" aria-hidden="true" />
              <h2 className="text-lg font-bold text-agri-950">Irrigation Parameters</h2>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.mainCropLabel} *
              </label>
              <input
                type="text"
                value={crop}
                onChange={(e) => {
                  editedFieldsRef.current.crop = true;
                  setCrop(e.target.value);
                }}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Crop Growth Stage *
              </label>
              <select
                value={stage}
                onChange={(e) => {
                  editedFieldsRef.current.stage = true;
                  setStage(e.target.value);
                }}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
              >
                {CROP_STAGES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  {t.profileForm.soilTypeLabel}
                </label>
                <select
                  value={soil}
                  onChange={(e) => {
                    editedFieldsRef.current.soil = true;
                    setSoil(e.target.value as SoilType);
                  }}
                  className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                >
                  {SOIL_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  {t.profileForm.irrigationMethodLabel}
                </label>
                <select
                  value={method}
                  onChange={(e) => {
                    editedFieldsRef.current.method = true;
                    setMethod(e.target.value as IrrigationMethod);
                  }}
                  className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                >
                  {IRRIGATION_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Measured Soil Moisture % (Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={soilMoistureInput}
                  onChange={(e) => setSoilMoistureInput(e.target.value)}
                  placeholder="Leave blank if not measured"
                  className="min-h-[48px] w-full rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Village / District for Weather
                </label>
                <input
                  type="text"
                  aria-label="Village or district for weather"
                  value={locationInput}
                  onChange={(e) => {
                    editedFieldsRef.current.location = true;
                    setLocationInput(e.target.value);
                  }}
                  placeholder="e.g., Guntur, Andhra Pradesh"
                  className="min-h-[48px] w-full rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                />
                {savedFarmLocation ? (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600">
                    <span>
                      {isUsingCustomLocation
                        ? 'Custom location overrides saved farm profile.'
                        : trimmedLocation
                          ? 'Using saved farm location.'
                          : 'Leave blank to use saved farm profile.'}
                    </span>
                    {isUsingCustomLocation || !trimmedLocation ? (
                      <button
                        type="button"
                        onClick={() => {
                          editedFieldsRef.current.location = false;
                          setLocationInput(savedFarmLocation);
                        }}
                        className="font-semibold text-agri-700 hover:underline"
                      >
                        Use saved farm
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-agri-200 bg-agri-50/60 p-3 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={waterScarcity}
                onChange={(e) => setWaterScarcity(e.target.checked)}
                className="h-5 w-5 rounded border-agri-300 text-agri-600 focus:ring-agri-500"
              />
              <span>Water scarcity / limited borewell or canal supply</span>
            </label>

            <Button type="submit" size="lg" className="w-full" disabled={loading || !crop.trim()}>
              {loading ? t.common.loading : 'Get Transparent Irrigation Advice'}
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          {loading ? (
            <CardSkeleton />
          ) : error ? (
            <ErrorState
              title="Irrigation Advice Error"
              message={error}
              onRetry={() => void fetchAdvice()}
            />
          ) : !advice ? (
            <Card>
              <EmptyState
                title="Ready for Transparent Analysis"
                description="Enter your crop stage, soil, irrigation method, and location to combine live weather with transparent agronomic factors."
              />
            </Card>
          ) : (
            <Card className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-agri-100 pb-3">
                <div className="flex items-start gap-2.5">
                  <Sprout className="mt-0.5 h-5 w-5 shrink-0 text-agri-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-lg font-bold text-agri-950">{advice.headline}</h2>
                    <p className="mt-0.5 text-xs text-slate-600">{advice.summary}</p>
                  </div>
                </div>
                <Badge variant={adviceMode === 'demo' ? 'demo' : 'live'}>
                  {adviceMode === 'demo' ? t.status.demoMode : 'Transparent Engine'}
                </Badge>
              </div>

              {/* Weather Context Used */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-950">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <div className="flex items-center gap-1.5">
                    <CloudSun className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    <span>Weather Context Used</span>
                  </div>
                  {advice.weatherUsed.available && advice.weatherUsed.locationSource ? (
                    <Badge variant="neutral">
                      {LOCATION_SOURCE_LABELS[advice.weatherUsed.locationSource]}
                    </Badge>
                  ) : null}
                </div>
                {advice.weatherUsed.available ? (
                  <p className="mt-1">
                    <strong>Location Used:</strong> {advice.weatherUsed.locationLabel}
                    {advice.weatherUsed.coordinates
                      ? ` (${advice.weatherUsed.coordinates.latitude.toFixed(4)}, ${advice.weatherUsed.coordinates.longitude.toFixed(4)})`
                      : ''}{' '}
                    · {advice.weatherUsed.currentTempC}°C · 24h Rain Prob:{' '}
                    {advice.weatherUsed.next24hRainProbPercent}% · 48h Rain:{' '}
                    {advice.weatherUsed.next48hRainMm} mm ({advice.weatherUsed.provider})
                  </p>
                ) : (
                  <p className="mt-1">{advice.weatherUsed.note}</p>
                )}
              </div>

              {/* Action Recommendations */}
              {advice.recommendations.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-agri-900">
                    <CheckCircle2 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                    <span>Recommended Actions</span>
                  </h3>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-800">
                    {advice.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Water Conservation Methods */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-agri-900">Water Conservation Practices</h3>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {advice.conservationMethods.map((item) => (
                    <li key={item} className="rounded-xl bg-earth-50 p-2.5">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Transparent Factors */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-agri-900">
                  <Info className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>Factors Behind This Recommendation</span>
                </h3>
                <div className="space-y-2">
                  {advice.factors.map((factor) => (
                    <div
                      key={factor.factor}
                      className="rounded-xl border border-agri-200 bg-agri-50/50 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-agri-950">{factor.factor}</span>
                        <Badge variant="neutral">{factor.observedValue}</Badge>
                      </div>
                      <p className="mt-1 text-slate-700">{factor.impact}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Uncertainties */}
              {advice.uncertainties.length > 0 ? (
                <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="flex items-center gap-1.5 font-bold">
                    <HelpCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    <span>Uncertainties &amp; Field Verification</span>
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    {advice.uncertainties.map((u) => (
                      <li key={u}>{u}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="text-[11px] text-slate-500">
                <strong>Source:</strong> {adviceSource} · {advice.disclaimer}
              </p>
            </Card>
          )}
        </div>
      </div>
    </ModulePageShell>
  );
}
