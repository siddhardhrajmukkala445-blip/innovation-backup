import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  HelpCircle,
  History,
  Info,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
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
import { analyzeCropHealth, fetchCropReports } from '../services/cropMarketSchemeService';
import { isFarmerProfileComplete } from '../services/voiceKrishiService';
import type { CropAnalysisResult, CropReportDTO, DataMode } from '../types';
import { ALLOWED_CROP_IMAGE_ACCEPT, validateSelectedCropImage } from '../utils/cropImage';

const HISTORY_PAGE_SIZE = 5;
const MEANINGFUL_TEXT_REGEX = /\p{L}/u;
const UNSAFE_MARKUP_REGEX = /[<>{}[\]$;]/;

const SYMPTOM_TAGS = [
  'Yellowing leaves',
  'Brown spots / lesions',
  'Leaf curling',
  'Wilting / drooping',
  'White powder / mold',
  'Visible insects / borers',
];

function validateCropNameInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Enter a crop name (for example, Paddy, Cotton, Groundnut) to enable analysis.';
  }
  if (trimmed.length < 2) {
    return 'Crop name must be at least 2 characters.';
  }
  if (trimmed.length > 100) {
    return 'Crop name must be 100 characters or fewer.';
  }
  if (!MEANINGFUL_TEXT_REGEX.test(trimmed) || UNSAFE_MARKUP_REGEX.test(trimmed)) {
    return 'Please enter a valid crop name without special symbols.';
  }
  return null;
}

function validateCropStageInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length < 2) {
    return 'Growth stage must be at least 2 characters when provided.';
  }
  if (trimmed.length > 80) {
    return 'Growth stage must be 80 characters or fewer.';
  }
  if (!MEANINGFUL_TEXT_REGEX.test(trimmed) || UNSAFE_MARKUP_REGEX.test(trimmed)) {
    return 'Please enter a valid growth stage (for example, Vegetative, Flowering).';
  }
  return null;
}

export function CropDoctorPage() {
  const { language, t } = useLanguage();
  const {
    farmerProfile,
    hasCompletedOnboarding,
    ensureFarmerSynced,
    health,
    isDemoMode,
    addRecommendation,
  } = useApp();

  const [cropName, setCropName] = useState(farmerProfile.mainCrop || '');
  const [cropStage, setCropStage] = useState(farmerProfile.cropStage || '');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<CropAnalysisResult | null>(null);
  const [analysisMode, setAnalysisMode] = useState<DataMode>('demo');
  const [analysisSource, setAnalysisSource] = useState<string>('');
  const [analysisPersisted, setAnalysisPersisted] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [historyReports, setHistoryReports] = useState<CropReportDTO[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyMode, setHistoryMode] = useState<DataMode>('demo');
  const [historySource, setHistorySource] = useState<string>('');
  const [historyPersisted, setHistoryPersisted] = useState<boolean>(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  const editedFieldsRef = useRef({ cropName: false, cropStage: false });
  const previewUrlRef = useRef<string | null>(null);
  const filePickTokenRef = useRef(0);
  const submittingRef = useRef(false);
  const historyRecoveryAttemptedRef = useRef<string | null>(null);

  const geminiLive = Boolean(health?.capabilities.gemini.configured);

  useEffect(() => {
    if (!editedFieldsRef.current.cropName && farmerProfile.mainCrop) {
      setCropName(farmerProfile.mainCrop);
    }
    if (!editedFieldsRef.current.cropStage && farmerProfile.cropStage) {
      setCropStage(farmerProfile.cropStage);
    }
  }, [farmerProfile.cropStage, farmerProfile.mainCrop]);

  const replacePreviewUrl = useCallback((nextUrl: string | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const loadCropHistory = useCallback(
    async (targetFarmerId: string, page: number) => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await fetchCropReports({
          farmerId: targetFarmerId,
          page,
          limit: HISTORY_PAGE_SIZE,
        });
        setHistoryReports(res.data.reports);
        setHistoryPage(res.data.pagination.page);
        setHistoryTotal(res.data.pagination.total);
        setHistoryTotalPages(res.data.pagination.totalPages);
        setHistoryMode(res.meta.mode);
        setHistorySource(res.meta.source);
        setHistoryPersisted(Boolean(res.meta.persisted));
        historyRecoveryAttemptedRef.current = null;
      } catch (err) {
        if (
          err instanceof ApiClientError &&
          err.code === 'FARMER_NOT_FOUND' &&
          hasCompletedOnboarding &&
          historyRecoveryAttemptedRef.current !== targetFarmerId
        ) {
          historyRecoveryAttemptedRef.current = targetFarmerId;
          const recovered = await ensureFarmerSynced();
          if (recovered?.id && recovered.id !== targetFarmerId) {
            return;
          }
        }
        setHistoryError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load previous crop analysis reports.'
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [ensureFarmerSynced, hasCompletedOnboarding]
  );

  useEffect(() => {
    if (!farmerProfile.id) {
      setHistoryReports([]);
      setHistoryTotal(0);
      setHistoryTotalPages(1);
      setHistoryError(null);
      return;
    }
    void loadCropHistory(farmerProfile.id, historyPage);
  }, [farmerProfile.id, historyPage, loadCropHistory]);

  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((item) => item !== symptom) : [...prev, symptom]
    );
  };

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file) return;
    const pickToken = ++filePickTokenRef.current;
    setFileError(null);

    const validation = await validateSelectedCropImage(file);
    if (pickToken !== filePickTokenRef.current) {
      return;
    }

    if (!validation.valid) {
      setFileError(validation.error);
      return;
    }

    const nextObjectUrl = URL.createObjectURL(file);
    setImageFile(file);
    replacePreviewUrl(nextObjectUrl);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    void handleSelectedFile(picked);
  };

  const handleRemoveImage = () => {
    filePickTokenRef.current += 1;
    replacePreviewUrl(null);
    setImageFile(null);
    setFileError(null);
  };

  const cropNameError = validateCropNameInput(cropName);
  const cropStageError = validateCropStageInput(cropStage);
  const hasObservationInput = Boolean(
    imageFile || selectedSymptoms.length > 0 || notes.trim().length > 0
  );
  const canSubmit = !cropNameError && !cropStageError && hasObservationInput;

  const runAnalysis = async () => {
    if (submittingRef.current || loading) return;

    if (cropNameError) {
      setApiError(cropNameError);
      return;
    }
    if (cropStageError) {
      setApiError(cropStageError);
      return;
    }
    if (!hasObservationInput) {
      setApiError('Please capture/upload a photo, select a symptom, or enter additional notes.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setApiError(null);

    try {
      let activeFarmerId = farmerProfile.id;
      if (hasCompletedOnboarding && isFarmerProfileComplete(farmerProfile)) {
        const synced = await ensureFarmerSynced();
        if (synced?.id) {
          activeFarmerId = synced.id;
        }
      }

      const res = await analyzeCropHealth({
        ...(activeFarmerId ? { farmerId: activeFarmerId } : {}),
        crop: cropName.trim(),
        ...(cropStage.trim() ? { cropStage: cropStage.trim() } : {}),
        symptoms: selectedSymptoms,
        notes,
        language,
        imageFile,
      });

      setAnalysis(res.data);
      setAnalysisMode(res.meta.mode);
      setAnalysisSource(res.meta.source);
      setAnalysisPersisted(Boolean(res.meta.persisted));

      addRecommendation({
        id: res.data.id,
        moduleId: 'crop-doctor',
        title: `CropDoctor: ${res.data.crop}`,
        summary: res.data.possibleConditions[0] ?? res.data.uncertaintyNote,
        tag: res.meta.mode === 'demo' ? t.status.demoMode : 'CropDoctor',
        isSample: res.meta.mode === 'demo',
      });

      if (activeFarmerId) {
        if (historyPage !== 1) {
          setHistoryPage(1);
        } else {
          void loadCropHistory(activeFarmerId, 1);
        }
      }
    } catch (err) {
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to analyze crop image. Please check connection and try again.'
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  return (
    <ModulePageShell
      moduleId="crop-doctor"
      badgeVariant={geminiLive ? 'live' : 'demo'}
      badgeText={geminiLive ? 'Gemini Vision Ready' : t.status.demoMode}
    >
      <SafetyDisclaimer message={t.guardrails.chemicalSafetyNote} variant="warning" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="flex items-center gap-2 border-b border-agri-100 pb-3">
              <Stethoscope className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-agri-950">Symptom &amp; Photo Triage</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="crop-doctor-crop-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  {t.profileForm.mainCropLabel} *
                </label>
                <input
                  id="crop-doctor-crop-name"
                  type="text"
                  value={cropName}
                  onChange={(e) => {
                    editedFieldsRef.current.cropName = true;
                    setCropName(e.target.value);
                  }}
                  placeholder={t.profileForm.mainCropPlaceholder}
                  aria-invalid={Boolean(cropNameError)}
                  className={`min-h-[48px] w-full rounded-xl border px-4 py-2 text-base focus:outline-none ${
                    cropNameError
                      ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600'
                      : 'border-agri-200 focus:border-agri-600'
                  }`}
                  required
                />
                {cropNameError ? (
                  <p className="mt-1 text-xs font-medium text-amber-800">{cropNameError}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="crop-doctor-crop-stage"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Crop Stage (Optional)
                </label>
                <input
                  id="crop-doctor-crop-stage"
                  type="text"
                  value={cropStage}
                  onChange={(e) => {
                    editedFieldsRef.current.cropStage = true;
                    setCropStage(e.target.value);
                  }}
                  placeholder="e.g., Vegetative, Flowering"
                  aria-invalid={Boolean(cropStageError)}
                  className={`min-h-[48px] w-full rounded-xl border px-4 py-2 text-base focus:outline-none ${
                    cropStageError
                      ? 'border-red-300 bg-red-50/40 focus:border-red-600'
                      : 'border-agri-200 focus:border-agri-600'
                  }`}
                />
                {cropStageError ? (
                  <p className="mt-1 text-xs font-medium text-red-700">{cropStageError}</p>
                ) : null}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Observed Symptoms
              </span>
              <div className="flex flex-wrap gap-2">
                {SYMPTOM_TAGS.map((symptom) => {
                  const active = selectedSymptoms.includes(symptom);
                  return (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => toggleSymptom(symptom)}
                      className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-agri-600 bg-agri-600 text-white'
                          : 'border-agri-200 bg-agri-50 text-agri-900 hover:bg-agri-100'
                      }`}
                    >
                      {symptom}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Camera Capture & Image Upload */}
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-slate-800">
                Crop / Leaf Photo (JPEG, JPG, PNG, WebP · Max 5 MB)
              </span>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-agri-300 bg-agri-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-agri-700">
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span>Capture Camera Photo</span>
                  <input
                    type="file"
                    accept={ALLOWED_CROP_IMAGE_ACCEPT}
                    capture="environment"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-agri-300 bg-white px-4 py-2.5 text-sm font-semibold text-agri-800 transition-colors hover:bg-agri-50">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  <span>Upload From Device</span>
                  <input
                    type="file"
                    accept={ALLOWED_CROP_IMAGE_ACCEPT}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              {fileError ? (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  <p className="font-semibold leading-relaxed">{fileError}</p>
                  <button
                    type="button"
                    onClick={() => setFileError(null)}
                    aria-label="Dismiss image upload error"
                    className="shrink-0 rounded-md p-1 text-red-700 hover:bg-red-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {previewUrl && imageFile ? (
                <div className="overflow-hidden rounded-2xl border border-agri-200 bg-agri-50/60 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-800">
                      {imageFile.name} ({Math.max(1, Math.round(imageFile.size / 1024))} KB)
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <img
                    src={previewUrl}
                    alt="Selected crop leaf preview"
                    className="max-h-60 w-full rounded-xl bg-white object-contain"
                  />
                </div>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="crop-doctor-notes"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Additional Notes
              </label>
              <textarea
                id="crop-doctor-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe when symptoms started, affected area, or recent weather..."
                className="w-full rounded-xl border border-agri-200 px-4 py-2.5 text-sm focus:border-agri-600 focus:outline-none"
              />
            </div>

            {!canSubmit ? (
              <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  {cropNameError
                    ? `Submission disabled: ${cropNameError}`
                    : cropStageError
                      ? `Submission disabled: ${cropStageError}`
                      : 'Upload a crop photo, select at least one symptom, or add notes to run analysis.'}
                </span>
              </p>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={loading || !canSubmit}>
              {loading ? t.common.loading : 'Analyze Crop Symptoms'}
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          {loading ? (
            <CardSkeleton />
          ) : apiError ? (
            <ErrorState
              title="Crop Analysis Failed"
              message={apiError}
              onRetry={() => void runAnalysis()}
            />
          ) : !analysis ? (
            <Card>
              <EmptyState
                title="Ready for Crop Triage"
                description="Capture or upload a clear photo of the affected leaf/plant and select observed symptoms. Temporary uploads are deleted immediately after processing."
              />
            </Card>
          ) : (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-agri-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-agri-950">
                    Triage Findings: {analysis.crop}
                  </h2>
                  {analysis.cropStage ? (
                    <p className="text-xs text-slate-600">Growth Stage: {analysis.cropStage}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={analysisMode === 'demo' ? 'demo' : 'live'}>
                    {analysisMode === 'demo' ? t.status.demoMode : 'Gemini Analysis'}
                  </Badge>
                  <Badge variant="warning">
                    {analysis.confidenceLevel === 'unavailable'
                      ? 'Confidence: UNAVAILABLE (No AI Diagnosis)'
                      : `Confidence: ${analysis.confidenceLevel.toUpperCase()} (Not Guaranteed)`}
                  </Badge>
                </div>
              </div>

              {analysisMode === 'demo' ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="font-bold">Demo Mode Notice — No Disease Identification Performed</p>
                  <p className="mt-1">
                    Your photo and inputs were validated safely, but live Gemini Vision is not
                    active. No disease identification or diagnostic confidence score was generated.
                  </p>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-agri-900">
                  {analysisMode === 'demo' ? 'Demo Mode Status' : 'Possible Conditions'}
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-800">
                  {analysis.possibleConditions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-agri-900">
                  <Eye className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>Visible / Reported Symptoms</span>
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                  {analysis.visibleSymptoms.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <p className="flex items-center gap-1.5 font-bold">
                  <HelpCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>Uncertainty Notice</span>
                </p>
                <p className="mt-1">{analysis.uncertaintyNote}</p>
              </div>

              <div className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-agri-900">
                  <CheckCircle2 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>Safe Preventive Measures (IPM)</span>
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                  {analysis.preventiveMeasures.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-agri-200 bg-agri-50 p-3 text-xs text-agri-950">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>Expert Referral</span>
                </p>
                <p className="mt-1">{analysis.expertReferral}</p>
              </div>

              <p className="text-[11px] text-slate-500">
                <strong>Source:</strong> {analysisSource} ·{' '}
                {analysisPersisted ? 'Saved to MongoDB' : 'Temporary Demo Session'} ·{' '}
                {analysis.safetyDisclaimer}
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Farmer-Scoped Crop Analysis History */}
      <Card className="mt-6 space-y-4" aria-labelledby="crop-history-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-agri-100 pb-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 id="crop-history-heading" className="text-lg font-bold text-agri-950">
              Crop Analysis History
            </h2>
            {farmerProfile.id ? (
              <Badge variant={historyMode === 'live' && historyPersisted ? 'live' : 'demo'}>
                {historyTotal} {historyTotal === 1 ? 'Report' : 'Reports'}
              </Badge>
            ) : null}
          </div>

          {farmerProfile.id ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={historyLoading}
              onClick={() => {
                if (farmerProfile.id) {
                  void loadCropHistory(farmerProfile.id, historyPage);
                }
              }}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh History
            </Button>
          ) : null}
        </div>

        {!farmerProfile.id ? (
          <EmptyState
            title="Farm Profile Needed for Report History"
            description="Complete your Farm Setup or Profile so CropDoctor can keep your previous crop triage reports organized in one place."
            action={
              <Link
                to="/onboarding"
                className="inline-flex min-h-[40px] items-center rounded-xl bg-agri-600 px-4 py-2 text-xs font-semibold text-white hover:bg-agri-700"
              >
                Complete Farm Setup
              </Link>
            }
          />
        ) : historyLoading ? (
          <CardSkeleton />
        ) : historyError ? (
          <ErrorState
            title="Could Not Load Crop History"
            message={historyError}
            onRetry={() => {
              if (farmerProfile.id) {
                void loadCropHistory(farmerProfile.id, historyPage);
              }
            }}
          />
        ) : (
          <>
            {isDemoMode || !historyPersisted ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <strong>Temporary Demo Mode History:</strong> Reports shown here are kept in
                temporary server memory for the current session only and will not survive server
                restarts.
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Showing your saved reports from <strong>{historySource}</strong> (newest first).
              </p>
            )}

            {historyReports.length === 0 ? (
              <EmptyState
                title="No crop analysis reports yet"
                description="Run a crop symptom or photo check above. Your saved triage summaries for this farm profile will appear here."
              />
            ) : (
              <div className="space-y-3">
                {historyReports.map((report) => {
                  const isExpanded = expandedReportId === report.id;
                  return (
                    <div
                      key={report.id}
                      className="rounded-2xl border border-agri-200 bg-agri-50/40 p-4 transition-colors"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-agri-950">{report.crop}</h3>
                            {report.cropStage ? (
                              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-agri-100">
                                {report.cropStage}
                              </span>
                            ) : null}
                            <Badge variant={report.mode === 'demo' ? 'demo' : 'live'}>
                              {report.mode === 'demo' ? 'DEMO' : 'LIVE'}
                            </Badge>
                            <Badge variant="neutral">
                              {report.imageAnalyzed
                                ? `Photo (${report.imageMimeType ?? 'image'})`
                                : 'Symptoms Only'}
                            </Badge>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {new Date(report.createdAt).toLocaleString()} · Confidence:{' '}
                            <span className="font-semibold uppercase">
                              {report.confidenceLevel}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReportId((prev) => (prev === report.id ? null : report.id))
                          }
                          aria-expanded={isExpanded}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-agri-200 bg-white px-3 py-1 text-xs font-semibold text-agri-800 hover:bg-agri-50"
                        >
                          <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <p className="mt-2 text-xs text-slate-800">{report.triageSummary}</p>

                      {report.symptoms.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {report.symptoms.map((sym) => (
                            <span
                              key={sym}
                              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-slate-700 border border-agri-100"
                            >
                              {sym}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {isExpanded ? (
                        <div className="mt-3 space-y-2 border-t border-agri-100 pt-3 text-xs text-slate-700">
                          {report.notes ? (
                            <p>
                              <strong>Notes:</strong> {report.notes}
                            </p>
                          ) : null}
                          {report.uncertaintyNote ? (
                            <p>
                              <strong>Uncertainty:</strong> {report.uncertaintyNote}
                            </p>
                          ) : null}
                          {report.preventiveMeasures.length > 0 ? (
                            <div>
                              <p className="font-semibold text-agri-900">
                                Safe Preventive Measures:
                              </p>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                {report.preventiveMeasures.map((measure) => (
                                  <li key={measure}>{measure}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {report.expertReferral ? (
                            <p>
                              <strong>Expert Referral:</strong> {report.expertReferral}
                            </p>
                          ) : null}
                          <p className="text-[11px] text-slate-500">
                            <strong>Source:</strong> {report.source} · {report.safetyNotice}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {historyTotalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-agri-100 pt-3 text-xs">
                <span className="font-medium text-slate-600">
                  Page {historyPage} of {historyTotalPages} ({historyTotal} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={historyPage <= 1 || historyLoading}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={historyPage >= historyTotalPages || historyLoading}
                    onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </Card>
    </ModulePageShell>
  );
}
