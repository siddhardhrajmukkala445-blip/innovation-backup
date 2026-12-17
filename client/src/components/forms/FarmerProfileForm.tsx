import { Check, Droplets, Layers, MapPin, Sprout, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from '../../hooks/useLanguage';
import {
  SUPPORTED_LANGUAGES,
  type FarmerProfile,
  type IrrigationMethod,
  type LanguageCode,
  type SoilType,
} from '../../types';
import { Button } from '../ui/Button';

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

const QUICK_CROPS = ['Paddy', 'Cotton', 'Maize', 'Groundnut', 'Chilli', 'Wheat', 'Millets', 'Turmeric'];

interface FarmerProfileFormProps {
  initialProfile: FarmerProfile;
  onSubmit: (profile: FarmerProfile) => Promise<unknown> | void;
  stepped?: boolean;
  submitLabel?: string;
}

export function FarmerProfileForm({
  initialProfile,
  onSubmit,
  stepped = false,
  submitLabel,
}: FarmerProfileFormProps) {
  const t = useTranslation();
  const [form, setForm] = useState<FarmerProfile>(initialProfile);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setForm(initialProfile);
    if (!initialProfile.id && !initialProfile.name) {
      setSavedNotice(false);
    }
  }, [initialProfile]);

  const updateField = <K extends keyof FarmerProfile>(key: K, value: FarmerProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setSavedNotice(false);
  };

  const validateStep = (targetStep: 0 | 1 | 2): boolean => {
    if (targetStep === 0) {
      if (!form.name.trim() || !form.village.trim() || !form.district.trim() || !form.state.trim()) {
        setError(t.common.requiredField);
        return false;
      }
    }
    if (targetStep === 1) {
      if (!form.landAreaAcres.trim() || !form.mainCrop.trim()) {
        setError(t.common.requiredField);
        return false;
      }
      const acres = Number(form.landAreaAcres);
      if (!Number.isFinite(acres) || acres <= 0 || acres > 1000) {
        setError('Land area must be between 0.1 and 1000 acres.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validateStep(0)) {
      if (stepped) setStep(0);
      return;
    }
    if (!validateStep(1)) {
      if (stepped) setStep(1);
      return;
    }

    setError(null);
    setSavedNotice(false);
    setIsSubmitting(true);

    try {
      await onSubmit({
        ...form,
        name: form.name.trim(),
        village: form.village.trim(),
        district: form.district.trim(),
        state: form.state.trim(),
        landAreaAcres: form.landAreaAcres.trim(),
        mainCrop: form.mainCrop.trim(),
      });
      setSavedNotice(true);
    } catch (err) {
      setSavedNotice(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save farmer profile. Please check your connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const showStep0 = !stepped || step === 0;
  const showStep1 = !stepped || step === 1;
  const showStep2 = !stepped || step === 2;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {stepped ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-agri-800">
            <span>
              {t.onboarding.stepOf} {step + 1} / 3
            </span>
            <span>{t.onboarding.stepTitles[step]}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`h-2 rounded-full transition-colors ${
                  idx <= step ? 'bg-agri-600' : 'bg-agri-200'
                }`}
              />
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      ) : null}

      {savedNotice && !stepped ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-agri-300 bg-agri-100 px-4 py-3 text-sm font-semibold text-agri-900"
        >
          <Check className="h-4 w-4 text-agri-700" aria-hidden="true" />
          <span>{t.profileForm.profileSavedNotice}</span>
        </div>
      ) : null}

      {showStep0 ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-agri-900">
            <User className="h-4 w-4 text-agri-700" aria-hidden="true" />
            <span>{t.onboarding.stepTitles[0]}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.nameLabel} *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={t.profileForm.namePlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                  {t.profileForm.villageLabel} *
                </span>
              </label>
              <input
                type="text"
                value={form.village}
                onChange={(e) => updateField('village', e.target.value)}
                placeholder={t.profileForm.villagePlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.districtLabel} *
              </label>
              <input
                type="text"
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder={t.profileForm.districtPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.stateLabel} *
              </label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => updateField('state', e.target.value)}
                placeholder={t.profileForm.statePlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>
          </div>
        </div>
      ) : null}

      {showStep1 ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-agri-900">
            <Sprout className="h-4 w-4 text-agri-700" aria-hidden="true" />
            <span>{t.onboarding.stepTitles[1]}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.landAreaLabel} *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.landAreaAcres}
                onChange={(e) => updateField('landAreaAcres', e.target.value)}
                placeholder={t.profileForm.landAreaPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                {t.profileForm.mainCropLabel} *
              </label>
              <input
                type="text"
                value={form.mainCrop}
                onChange={(e) => updateField('mainCrop', e.target.value)}
                placeholder={t.profileForm.mainCropPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-agri-600 focus:outline-none focus:ring-2 focus:ring-agri-200"
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_CROPS.map((crop) => {
              const selected = form.mainCrop.toLowerCase() === crop.toLowerCase();
              return (
                <button
                  key={crop}
                  type="button"
                  onClick={() => updateField('mainCrop', crop)}
                  className={`min-h-[38px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-agri-600 bg-agri-600 text-white'
                      : 'border-agri-200 bg-agri-50 text-agri-900 hover:bg-agri-100'
                  }`}
                >
                  {crop}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {showStep2 ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-agri-900">
            <Layers className="h-4 w-4 text-agri-700" aria-hidden="true" />
            <span>{t.onboarding.stepTitles[2]}</span>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-800">
              {t.profileForm.soilTypeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {SOIL_OPTIONS.map((soil) => {
                const selected = form.soilType === soil;
                return (
                  <button
                    key={soil}
                    type="button"
                    onClick={() => updateField('soilType', soil)}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-sm font-semibold transition-all ${
                      selected
                        ? 'border-agri-600 bg-agri-600 text-white shadow-sm'
                        : 'border-agri-200 bg-white text-slate-800 hover:bg-agri-50'
                    }`}
                  >
                    {soil}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <Droplets className="h-4 w-4 text-sky-600" aria-hidden="true" />
                {t.profileForm.irrigationMethodLabel}
              </span>
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {IRRIGATION_OPTIONS.map((method) => {
                const selected = form.irrigationMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => updateField('irrigationMethod', method)}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-all ${
                      selected
                        ? 'border-agri-600 bg-agri-600 text-white shadow-sm'
                        : 'border-agri-200 bg-white text-slate-800 hover:bg-agri-50'
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-800">
              {t.profileForm.preferredLanguageLabel}
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const selected = form.preferredLanguage === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => updateField('preferredLanguage', lang.code as LanguageCode)}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-center transition-all ${
                      selected
                        ? 'border-agri-600 bg-agri-600 text-white shadow-sm'
                        : 'border-agri-200 bg-white text-slate-800 hover:bg-agri-50'
                    }`}
                  >
                    <div className="text-sm font-bold">{lang.nativeName}</div>
                    <div className={`text-[11px] ${selected ? 'text-agri-100' : 'text-slate-500'}`}>
                      {lang.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {stepped && step > 0 ? (
          <Button type="button" variant="outline" size="lg" onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}>
            {t.common.back}
          </Button>
        ) : (
          <div />
        )}

        {stepped && step < 2 ? (
          <Button
            key="step-next-button"
            type="button"
            variant="primary"
            size="lg"
            onClick={handleNext}
            disabled={isSubmitting}
          >
            {t.common.next}
          </Button>
        ) : (
          <Button
            key="profile-submit-button"
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            {isSubmitting ? t.common.loading : (submitLabel ?? t.profileForm.saveProfile)}
          </Button>
        )}
      </div>
    </form>
  );
}
