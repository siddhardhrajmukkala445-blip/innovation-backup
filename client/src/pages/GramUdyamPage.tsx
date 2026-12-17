import {
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Clock,
  Factory,
  IndianRupee,
  MapPin,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
import {
  calculateProsperityEstimateApi,
  fetchProsperityIdeas,
  fetchProsperityRecommendations,
  saveProsperityRecommendationApi,
} from '../services/prosperityService';
import type {
  DataMode,
  ProsperityEstimateResult,
  ProsperityIdea,
  SavedProsperityRecommendationDTO,
} from '../types';

const RESOURCE_OPTIONS = [
  'Paddy Straw / Crop Residue',
  'Cow Dung / Livestock Waste',
  'Millets / Grains',
  'Milk / Dairy',
  'Fruits / Vegetables',
  'Oilseeds / Pulses',
  'Dry Chillies / Spices',
  'Orchard / Flowering Crops',
];

const INTEREST_OPTIONS = [
  'Agricultural Waste Utilization',
  'Small-Scale Food Processing',
  'Value-Added Agricultural Product',
  'Local Rural Enterprise',
];

const WORKING_CAPITAL_BUFFER_PERCENT = 15;

function mapCropToSuggestedResource(mainCrop: string): string {
  const lower = mainCrop.trim().toLowerCase();
  if (!lower) return '';
  if (lower.includes('paddy') || lower.includes('rice') || lower.includes('cotton')) {
    return 'Paddy Straw / Crop Residue';
  }
  if (lower.includes('chilli') || lower.includes('turmeric') || lower.includes('spice')) {
    return 'Dry Chillies / Spices';
  }
  if (lower.includes('millet') || lower.includes('maize') || lower.includes('wheat') || lower.includes('jowar')) {
    return 'Millets / Grains';
  }
  if (lower.includes('groundnut') || lower.includes('pulse') || lower.includes('gram') || lower.includes('soy')) {
    return 'Oilseeds / Pulses';
  }
  if (lower.includes('milk') || lower.includes('dairy')) {
    return 'Milk / Dairy';
  }
  if (lower.includes('fruit') || lower.includes('veg') || lower.includes('tomato') || lower.includes('banana')) {
    return 'Fruits / Vegetables';
  }
  return mainCrop.trim();
}

export function GramUdyamPage() {
  const { language, t } = useLanguage();
  const { farmerProfile, health, addRecommendation } = useApp();

  const savedProfileLocation = useMemo(
    () =>
      [farmerProfile.village, farmerProfile.district, farmerProfile.state]
        .filter(Boolean)
        .join(', '),
    [farmerProfile.district, farmerProfile.state, farmerProfile.village]
  );

  const mappedFarmerResource = useMemo(
    () => mapCropToSuggestedResource(farmerProfile.mainCrop || ''),
    [farmerProfile.mainCrop]
  );

  const [selectedResources, setSelectedResources] = useState<string[]>(() =>
    mappedFarmerResource ? [mappedFarmerResource] : ['Paddy Straw / Crop Residue']
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'Agricultural Waste Utilization',
    'Value-Added Agricultural Product',
  ]);
  const [budgetInr, setBudgetInr] = useState('35000');
  const [location, setLocation] = useState(savedProfileLocation);

  const editedResourcesRef = useRef(false);
  const editedLocationRef = useRef(false);

  useEffect(() => {
    if (!editedLocationRef.current) {
      setLocation(savedProfileLocation);
    }
  }, [savedProfileLocation]);

  useEffect(() => {
    if (!editedResourcesRef.current && mappedFarmerResource) {
      setSelectedResources([mappedFarmerResource]);
    }
  }, [mappedFarmerResource]);

  const availableResourceOptions = useMemo(() => {
    const extras = selectedResources.filter((r) => !RESOURCE_OPTIONS.includes(r));
    if (
      mappedFarmerResource &&
      !RESOURCE_OPTIONS.includes(mappedFarmerResource) &&
      !extras.includes(mappedFarmerResource)
    ) {
      extras.push(mappedFarmerResource);
    }
    return [...RESOURCE_OPTIONS, ...extras];
  }, [mappedFarmerResource, selectedResources]);

  const [ideas, setIdeas] = useState<ProsperityIdea[]>([]);
  const [ideasMode, setIdeasMode] = useState<DataMode>('demo');
  const [ideasSource, setIdeasSource] = useState('');
  const [locationUsedDisplay, setLocationUsedDisplay] = useState('');
  const [locationSourceDisplay, setLocationSourceDisplay] = useState<'farmer_profile' | 'custom_input' | ''>('');
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState<string | null>(null);
  const [selectedIdea, setSelectedIdea] = useState<ProsperityIdea | null>(null);

  // Deterministic calculator state
  const [ideaTitle, setIdeaTitle] = useState('Rural Value-Addition Unit');
  const [setupEquipmentCostInr, setSetupEquipmentCostInr] = useState('25000');
  const [workingCapitalBufferInr, setWorkingCapitalBufferInr] = useState('3750');
  const [monthlyRawMaterialCostInr, setMonthlyRawMaterialCostInr] = useState('8000');
  const [monthlyLaborAndUtilityCostInr, setMonthlyLaborAndUtilityCostInr] = useState('4000');
  const [monthlyPackagingAndTransportInr, setMonthlyPackagingAndTransportInr] = useState('2000');
  const [estimatedMonthlyUnits, setEstimatedMonthlyUnits] = useState('200');
  const [estimatedSellingPricePerUnitInr, setEstimatedSellingPricePerUnitInr] = useState('95');

  const [estimate, setEstimate] = useState<ProsperityEstimateResult | null>(null);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);

  const [savedHistory, setSavedHistory] = useState<SavedProsperityRecommendationDTO[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);

  const geminiLive = Boolean(health?.capabilities.gemini.configured);

  const loadSavedHistory = useCallback(async () => {
    if (!farmerProfile.id) {
      setSavedHistory([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const res = await fetchProsperityRecommendations(farmerProfile.id, 10);
      setSavedHistory(res.data.recommendations);
    } catch {
      // Non-fatal in case Demo Mode farmer expired across server restart
      setSavedHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [farmerProfile.id]);

  useEffect(() => {
    void loadSavedHistory();
  }, [loadSavedHistory]);

  const toggleResource = (value: string) => {
    editedResourcesRef.current = true;
    setSelectedResources((prev) =>
      prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]
    );
  };

  const toggleInterest = (value: string) => {
    setSelectedInterests((prev) =>
      prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]
    );
  };

  const applyIdeaToCalculator = (idea: ProsperityIdea) => {
    setSelectedIdea(idea);
    setIdeaTitle(idea.title);
    const p = idea.suggestedPresetCostsInr;
    setSetupEquipmentCostInr(String(p.setupEquipmentCostInr));
    setWorkingCapitalBufferInr(
      String(Math.round(p.setupEquipmentCostInr * (WORKING_CAPITAL_BUFFER_PERCENT / 100)))
    );
    setMonthlyRawMaterialCostInr(String(p.monthlyRawMaterialCostInr));
    setMonthlyLaborAndUtilityCostInr(String(p.monthlyLaborAndUtilityCostInr));
    setMonthlyPackagingAndTransportInr(String(p.monthlyPackagingAndTransportInr));
    setEstimatedMonthlyUnits(String(p.estimatedMonthlyUnits));
    setEstimatedSellingPricePerUnitInr(String(p.estimatedSellingPricePerUnitInr));
    setEstimate(null);
    setEstimateError(null);
    setSaveFeedback(null);
  };

  const handleGenerateIdeas = async (e?: FormEvent) => {
    e?.preventDefault();
    setSaveFeedback(null);

    if (location.trim().length < 2) {
      setIdeasError(
        'Please enter your village or district (or complete your farm profile location) before generating ideas.'
      );
      return;
    }

    const parsedBudget = Number(budgetInr);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 1000) {
      setIdeasError('Starting budget must be at least ₹1,000.');
      return;
    }

    if (selectedResources.length === 0 || selectedInterests.length === 0) {
      setIdeasError('Please select at least one available resource and one business interest.');
      return;
    }

    setIdeasLoading(true);
    setIdeasError(null);

    const locSource: 'farmer_profile' | 'custom_input' =
      savedProfileLocation && location.trim() === savedProfileLocation
        ? 'farmer_profile'
        : 'custom_input';

    try {
      const res = await fetchProsperityIdeas({
        ...(farmerProfile.id ? { farmerId: farmerProfile.id } : {}),
        resources: selectedResources,
        budgetInr: parsedBudget,
        location: location.trim(),
        locationSource: locSource,
        interests: selectedInterests,
        language,
      });

      setIdeas(res.data.ideas);
      setIdeasMode(res.meta.mode);
      setIdeasSource(res.meta.source);
      setLocationUsedDisplay(res.data.locationUsed);
      setLocationSourceDisplay(res.data.locationSource);

      if (res.data.ideas[0]) {
        applyIdeaToCalculator(res.data.ideas[0]);
        addRecommendation({
          id: res.data.ideas[0].id,
          moduleId: 'gram-udyam',
          title: res.data.ideas[0].title,
          summary: res.data.ideas[0].summary,
          tag: res.meta.mode === 'demo' ? t.status.demoMode : 'GramUdyam',
          isSample: res.meta.mode === 'demo',
        });
      }

      if (farmerProfile.id) {
        void loadSavedHistory();
      }
    } catch (err) {
      setIdeasError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to generate livelihood ideas. Please try again.'
      );
    } finally {
      setIdeasLoading(false);
    }
  };

  const handleCalculateEstimate = async (e?: FormEvent) => {
    e?.preventDefault();
    setSaveFeedback(null);

    const units = Number(estimatedMonthlyUnits);
    if (!Number.isFinite(units) || units <= 0) {
      setEstimateError('Estimated Monthly Sales Units must be greater than 0.');
      return;
    }

    const numericFields = [
      { label: 'Setup & Equipment Cost', value: Number(setupEquipmentCostInr) },
      { label: 'Working Capital Buffer', value: Number(workingCapitalBufferInr) },
      { label: 'Monthly Raw Material Cost', value: Number(monthlyRawMaterialCostInr) },
      { label: 'Monthly Labor & Utility Cost', value: Number(monthlyLaborAndUtilityCostInr) },
      { label: 'Packaging & Transport Cost', value: Number(monthlyPackagingAndTransportInr) },
      { label: 'Selling Price / Unit', value: Number(estimatedSellingPricePerUnitInr) },
    ];

    for (const field of numericFields) {
      if (!Number.isFinite(field.value) || field.value < 0) {
        setEstimateError(`${field.label} must be 0 or greater.`);
        return;
      }
    }

    setEstimateLoading(true);
    setEstimateError(null);

    try {
      const res = await calculateProsperityEstimateApi({
        ...(farmerProfile.id ? { farmerId: farmerProfile.id } : {}),
        language,
        saveToHistory: false,
        ...(location.trim().length >= 2 ? { locationUsed: location.trim() } : {}),
        ideaTitle: ideaTitle.trim() || 'Rural Enterprise Estimate',
        setupEquipmentCostInr: Number(setupEquipmentCostInr),
        workingCapitalBufferInr: Number(workingCapitalBufferInr),
        monthlyRawMaterialCostInr: Number(monthlyRawMaterialCostInr),
        monthlyLaborAndUtilityCostInr: Number(monthlyLaborAndUtilityCostInr),
        monthlyPackagingAndTransportInr: Number(monthlyPackagingAndTransportInr),
        estimatedMonthlyUnits: units,
        estimatedSellingPricePerUnitInr: Number(estimatedSellingPricePerUnitInr),
      });
      setEstimate(res.data);
    } catch (err) {
      setEstimateError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to calculate estimate. Please check your numbers.'
      );
    } finally {
      setEstimateLoading(false);
    }
  };

  const handleSaveBusinessPlan = async (idea: ProsperityIdea) => {
    if (!farmerProfile.id) {
      setSaveFeedback('Complete your Farmer Profile first to save business plans to your history.');
      return;
    }
    setSavingPlanId(idea.id);
    setSaveFeedback(null);
    try {
      await saveProsperityRecommendationApi({
        farmerId: farmerProfile.id,
        recordType: 'business_plan',
        language,
        title: idea.title,
        summary: `${idea.summary} ${idea.budgetNote ?? ''}`.trim(),
        actionItems: idea.basicPlanningSteps,
        ...(location.trim().length >= 2 ? { locationUsed: location.trim() } : {}),
        ...(Number(budgetInr) >= 1000 ? { budgetInr: Number(budgetInr) } : {}),
      });
      setSaveFeedback(`Saved plan "${idea.title}" to your history.`);
      await loadSavedHistory();
    } catch (err) {
      setSaveFeedback(
        err instanceof ApiClientError ? err.message : 'Unable to save business plan right now.'
      );
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleSaveCurrentEstimate = async () => {
    if (!estimate) return;
    if (!farmerProfile.id) {
      setSaveFeedback('Complete your Farmer Profile first to save cost estimates to your history.');
      return;
    }
    setSavingPlanId('current-estimate');
    setSaveFeedback(null);
    try {
      await saveProsperityRecommendationApi({
        farmerId: farmerProfile.id,
        recordType: 'cost_estimate',
        language,
        title: `ESTIMATE ONLY: ${estimate.ideaTitle}`,
        summary: `Setup ₹${estimate.outputs.estimatedSetupCostInr.toLocaleString('en-IN')} · Monthly Net Margin ₹${estimate.outputs.estimatedMonthlyNetMarginInr.toLocaleString('en-IN')} (${estimate.outputs.estimatedBreakEvenMonths !== null ? `~${estimate.outputs.estimatedBreakEvenMonths} mo payback` : 'not recoverable at current margin'}).`,
        actionItems: [...estimate.calculationNotes, ...(estimate.assumptions ?? [])],
        ...(location.trim().length >= 2 ? { locationUsed: location.trim() } : {}),
        estimate,
      });
      setSaveFeedback(`Saved estimate for "${estimate.ideaTitle}" to your history.`);
      await loadSavedHistory();
    } catch (err) {
      setSaveFeedback(
        err instanceof ApiClientError ? err.message : 'Unable to save estimate right now.'
      );
    } finally {
      setSavingPlanId(null);
    }
  };

  return (
    <ModulePageShell
      moduleId="gram-udyam"
      badgeVariant={geminiLive ? 'live' : 'demo'}
      badgeText={geminiLive ? 'Gemini + Estimator Ready' : t.status.demoMode}
    >
      <SafetyDisclaimer
        message="All financial numbers below are planning ESTIMATES ONLY computed deterministically from your inputs. Profitability and employment are never guaranteed."
        variant="warning"
      />

      {/* Step 1: Resource, Budget, Location & Interest Selector */}
      <Card>
        <form noValidate onSubmit={(e) => void handleGenerateIdeas(e)} className="space-y-5">
          <div className="flex items-center gap-2 border-b border-agri-100 pb-3">
            <Factory className="h-5 w-5 text-orange-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-agri-950">
              Rural Livelihood Opportunity Finder
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Village or District *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  editedLocationRef.current = true;
                  setLocation(e.target.value);
                }}
                placeholder="Enter your village or district (e.g., Tenali, Guntur)"
                className="min-h-[48px] w-full rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                required
              />
              {savedProfileLocation && location.trim() === savedProfileLocation ? (
                <p className="mt-1 text-[11px] text-slate-500">
                  Pre-filled from your saved farm profile location. Edit anytime for custom exploration.
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Approximate Starting Budget (₹ INR) *
              </label>
              <input
                type="number"
                min="1000"
                step="500"
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">
                Available Agricultural Resources ({selectedResources.length} selected)
              </span>
              {selectedResources.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    editedResourcesRef.current = true;
                    setSelectedResources([]);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Clear All
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {availableResourceOptions.map((item) => {
                const active = selectedResources.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleResource(item)}
                    className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-agri-600 bg-agri-600 text-white'
                        : 'border-agri-200 bg-agri-50 text-agri-900 hover:bg-agri-100'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-800">
              Business Interests
            </span>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = selectedInterests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-earth-600 bg-earth-600 text-white'
                        : 'border-earth-200 bg-earth-50 text-earth-900 hover:bg-earth-100'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" size="lg" disabled={ideasLoading}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{ideasLoading ? t.common.loading : 'Generate Livelihood Ideas'}</span>
          </Button>
        </form>
      </Card>

      {/* Step 2: Generated Ideas + Basic Business Plan */}
      {ideasLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : ideasError ? (
        <ErrorState
          title="Unable to Generate Ideas"
          message={ideasError}
          onRetry={() => void handleGenerateIdeas()}
        />
      ) : ideas.length === 0 ? (
        <EmptyState
          title="Explore Rural Livelihood Options"
          description="Select your available farm resources, budget, and interests above to view tailored value-addition, waste utilization, and food processing ideas."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-agri-950">Suggested Rural Enterprises</h2>
              {locationUsedDisplay ? (
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                  <span>
                    Location used: <strong>{locationUsedDisplay}</strong> (
                    {locationSourceDisplay === 'farmer_profile'
                      ? 'Saved farm profile'
                      : 'Custom input'}
                    )
                  </span>
                </p>
              ) : null}
            </div>
            <Badge variant={ideasMode === 'demo' ? 'demo' : 'live'}>
              {ideasMode === 'demo' ? t.status.sampleDataBadge : ideasSource}
            </Badge>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {ideas.map((idea) => {
              const active = selectedIdea?.id === idea.id;
              const withinBudget = idea.budgetSuitability === 'within_budget';
              return (
                <Card
                  key={idea.id}
                  className={`flex flex-col justify-between space-y-4 transition-all ${
                    active ? 'border-agri-600 ring-2 ring-agri-200 shadow-elevated' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <Badge variant="neutral">{idea.category}</Badge>
                      {idea.budgetSuitability ? (
                        <Badge variant={withinBudget ? 'live' : 'warning'}>
                          {withinBudget ? 'Within Budget' : 'Additional Funding Needed'}
                        </Badge>
                      ) : null}
                      {idea.isDemoData ? (
                        <Badge variant="demo">{t.status.sampleDataBadge}</Badge>
                      ) : null}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{idea.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-700">{idea.summary}</p>

                    {idea.budgetNote ? (
                      <div
                        className={`rounded-xl p-2.5 text-[11px] ${
                          withinBudget
                            ? 'bg-agri-50 text-agri-900'
                            : 'border border-amber-200 bg-amber-50 text-amber-950'
                        }`}
                      >
                        {idea.budgetNote}
                      </div>
                    ) : null}

                    <div>
                      <p className="text-xs font-bold text-agri-900">Basic Business Plan Steps:</p>
                      <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs text-slate-600">
                        {idea.basicPlanningSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-slate-800">Support &amp; Compliance:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                        {idea.supportAndComplianceNotes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl bg-amber-50 p-2.5 text-[11px] text-amber-950">
                      <p className="font-bold">Risks &amp; Uncertainty:</p>
                      <ul className="list-disc pl-4">
                        {idea.riskNotes.map((risk) => (
                          <li key={risk}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant={active ? 'primary' : 'outline'}
                      size="md"
                      onClick={() => applyIdeaToCalculator(idea)}
                      className="w-full"
                    >
                      <Calculator className="h-4 w-4" aria-hidden="true" />
                      <span>Load Into Estimator</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={savingPlanId === idea.id}
                      onClick={() => void handleSaveBusinessPlan(idea)}
                      className="w-full"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {savingPlanId === idea.id ? 'Saving...' : 'Save Business Plan'}
                      </span>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {saveFeedback ? (
        <div className="rounded-xl border border-agri-200 bg-agri-50 px-4 py-2.5 text-xs font-semibold text-agri-900">
          {saveFeedback}
        </div>
      ) : null}

      {/* Step 3: Deterministic Profitability & Cost Estimator */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form noValidate onSubmit={(e) => void handleCalculateEstimate(e)} className="space-y-4">
            <div className="flex items-center justify-between border-b border-agri-100 pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-agri-700" aria-hidden="true" />
                <h2 className="text-lg font-bold text-agri-950">
                  Simple Profitability Calculator
                </h2>
              </div>
              <Badge variant="warning">ESTIMATE ONLY</Badge>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Enterprise / Product Name
              </label>
              <input
                type="text"
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Setup &amp; Equipment Cost (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={setupEquipmentCostInr}
                  onChange={(e) => setSetupEquipmentCostInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Working Capital Buffer (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={workingCapitalBufferInr}
                  onChange={(e) => setWorkingCapitalBufferInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Presets assume a {WORKING_CAPITAL_BUFFER_PERCENT}% working capital buffer of equipment cost (editable).
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Monthly Raw Material (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyRawMaterialCostInr}
                  onChange={(e) => setMonthlyRawMaterialCostInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Monthly Labor &amp; Power (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyLaborAndUtilityCostInr}
                  onChange={(e) => setMonthlyLaborAndUtilityCostInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Packaging &amp; Transport (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyPackagingAndTransportInr}
                  onChange={(e) => setMonthlyPackagingAndTransportInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Estimated Monthly Sales Units
                </label>
                <input
                  type="number"
                  min="1"
                  value={estimatedMonthlyUnits}
                  onChange={(e) => setEstimatedMonthlyUnits(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Estimated Selling Price / Unit (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={estimatedSellingPricePerUnitInr}
                  onChange={(e) => setEstimatedSellingPricePerUnitInr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-agri-200 px-3.5 py-2 text-sm focus:border-agri-600 focus:outline-none"
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={estimateLoading}>
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
              <span>{estimateLoading ? t.common.loading : 'Calculate Deterministic Estimate'}</span>
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          {estimateLoading ? (
            <CardSkeleton />
          ) : estimateError ? (
            <ErrorState
              title="Calculation Failed"
              message={estimateError}
              onRetry={() => void handleCalculateEstimate()}
            />
          ) : !estimate ? (
            <Card>
              <EmptyState
                title="Run Your Cost & Margin Estimate"
                description="Adjust setup costs, recurring monthly expenses, and expected sales price, then click Calculate to see transparent math."
              />
            </Card>
          ) : (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-agri-100 pb-3">
                <h3 className="text-base font-bold text-agri-950">{estimate.ideaTitle}</h3>
                <Badge variant="warning">{estimate.label}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-earth-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Estimated Setup Cost
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    ₹{estimate.outputs.estimatedSetupCostInr.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Est. Monthly Recurring Cost
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    ₹{estimate.outputs.estimatedMonthlyRecurringCostInr.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="rounded-xl bg-agri-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Est. Monthly Selling Revenue
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-agri-800">
                    ₹{estimate.outputs.estimatedMonthlyRevenueInr.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="rounded-xl border border-agri-200 bg-white p-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Est. Monthly Net Margin
                  </p>
                  <p
                    className={`mt-1 text-lg font-extrabold ${
                      estimate.outputs.estimatedMonthlyNetMarginInr >= 0
                        ? 'text-agri-700'
                        : 'text-red-700'
                    }`}
                  >
                    ₹{estimate.outputs.estimatedMonthlyNetMarginInr.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-agri-200 bg-agri-50/70 p-3 text-xs text-agri-950">
                <p className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>
                    Estimated Payback Period:{' '}
                    {estimate.outputs.estimatedBreakEvenMonths !== null
                      ? `~${estimate.outputs.estimatedBreakEvenMonths} months (estimate)`
                      : 'Not recoverable at current negative/zero margin'}
                  </span>
                </p>
              </div>

              <div className="space-y-1 text-xs text-slate-700">
                <p className="font-bold text-slate-900">Transparent Breakdown:</p>
                <ul className="list-disc space-y-1 pl-4">
                  {estimate.calculationNotes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>

              {estimate.assumptions && estimate.assumptions.length > 0 ? (
                <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">Assumptions Included:</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {estimate.assumptions.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={savingPlanId === 'current-estimate'}
                onClick={() => void handleSaveCurrentEstimate()}
                className="w-full"
              >
                <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {savingPlanId === 'current-estimate'
                    ? 'Saving Estimate...'
                    : 'Save Estimate to Farmer History'}
                </span>
              </Button>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{estimate.disclaimer}</span>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Step 4: Saved Ideas, Business Plans & Estimates History */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-agri-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-agri-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-agri-950">
              Saved Ideas, Business Plans &amp; Estimates
            </h2>
          </div>
          <Badge variant="neutral">{savedHistory.length}</Badge>
        </div>

        {!farmerProfile.id ? (
          <p className="text-xs text-slate-600">
            Save your Farmer Profile to record and revisit Farm Income Ideas, business plans, and profitability estimates.
          </p>
        ) : historyLoading ? (
          <CardSkeleton />
        ) : savedHistory.length === 0 ? (
          <p className="text-xs text-slate-600">
            No saved business plans or estimates yet. Generate ideas or save a profitability calculation above to view your history.
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-agri-100 bg-agri-50/40 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{item.title}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="warning">ESTIMATE ONLY</Badge>
                    <Badge variant={item.isDemoData ? 'demo' : 'live'}>
                      {item.isDemoData ? t.status.sampleDataBadge : 'Saved'}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1 text-slate-700">{item.summary}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {item.locationUsed ? `Location: ${item.locationUsed} · ` : ''}
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </ModulePageShell>
  );
}
