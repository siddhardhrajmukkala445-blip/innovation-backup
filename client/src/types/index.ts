export type LanguageCode = 'te' | 'hi' | 'ta' | 'kn' | 'en';

export type ModuleId =
  | 'voice-krishi'
  | 'jal-advisor'
  | 'crop-doctor'
  | 'weather-mitra'
  | 'market-mitra'
  | 'scheme-mitra'
  | 'gram-udyam';

export type DataMode = 'live' | 'demo';

export type UserRole = 'farmer' | 'advisor' | 'guest' | 'admin';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  regionHint: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', regionHint: 'Andhra Pradesh & Telangana' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', regionHint: 'North & Central India' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', regionHint: 'Tamil Nadu & Puducherry' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', regionHint: 'Karnataka' },
  { code: 'en', name: 'English', nativeName: 'English', regionHint: 'All India' },
];

export interface ResponseMeta {
  mode: DataMode;
  source: string;
  fetchedAt: string;
  persisted?: boolean;
  disclaimer?: string;
}

export interface ApiResponse<T> {
  success: true;
  message?: string;
  meta: ResponseMeta;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta: {
    timestamp: string;
    path: string;
  };
}

export interface ServiceCapability {
  configured: boolean;
  mode: DataMode;
  provider: string;
}

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  readyState: number;
  statusLabel: 'connected' | 'connecting' | 'disconnected' | 'demo-fallback';
}

export interface DemoModeSummary {
  enabled: boolean;
  strategy: 'auto' | 'forced' | 'disabled';
  reason: string;
  label: string;
}

export interface HealthStatusData {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  supportedLanguages: LanguageCode[];
  demoMode: DemoModeSummary;
  database: DatabaseStatus;
  capabilities: {
    gemini: ServiceCapability;
    bhashini: ServiceCapability;
    weather: ServiceCapability;
    market: ServiceCapability;
  };
}

export type SoilType = 'Red Soil' | 'Black Cotton' | 'Alluvial' | 'Loamy' | 'Sandy' | 'Clay';

export type IrrigationMethod =
  | 'Drip Irrigation'
  | 'Sprinkler'
  | 'Canal / Borewell'
  | 'Rainfed'
  | 'Flood / Furrow';

export interface FarmerProfile {
  id?: string;
  name: string;
  village: string;
  district: string;
  state: string;
  landAreaAcres: string;
  mainCrop: string;
  cropStage?: string;
  soilType: SoilType;
  irrigationMethod: IrrigationMethod;
  preferredLanguage: LanguageCode;
  updatedAt?: string;
}

export interface ModuleRouteDefinition {
  id: ModuleId;
  path: string;
}

export interface RecommendationItem {
  id: string;
  moduleId: ModuleId;
  title: string;
  summary: string;
  tag: string;
  isSample: boolean;
}

export interface VoiceKrishiStructuredReply {
  language: LanguageCode;
  answer: string;
  recommendations: string[];
  warnings: string[];
  sources: string[];
}

export interface VoiceKrishiChatResponseData {
  reply: VoiceKrishiStructuredReply;
  conversationId?: string;
  farmerId?: string;
  persistedHistory: boolean;
  model?: string;
}

export type BhashiniTaskType = 'asr' | 'translation' | 'tts';

export interface BhashiniTaskCapability {
  taskType: BhashiniTaskType;
  available: boolean;
  supportedLanguages: LanguageCode[];
  pipelineId?: string;
  note: string;
}

export interface BhashiniCapabilitiesReport {
  configured: boolean;
  connected: boolean;
  mode: DataMode;
  fallbackMode: 'browser-speech-and-text';
  checkedAt: string;
  message: string;
  tasks: Record<BhashiniTaskType, BhashiniTaskCapability>;
}

export interface VoiceKrishiChatTurn {
  id: string;
  role: 'farmer' | 'assistant';
  text: string;
  language: LanguageCode;
  mode: DataMode;
  source?: string;
  timestamp: string;
  structured?: VoiceKrishiStructuredReply;
}

export interface WeatherCurrent {
  temperatureC: number;
  humidityPercent: number;
  precipitationMm: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  weatherCode: number;
  conditionLabel: string;
  observedAt: string;
}

export interface WeatherDailyForecast {
  date: string;
  weatherCode: number;
  conditionLabel: string;
  tempMinC: number;
  tempMaxC: number;
  precipitationSumMm: number;
  precipitationProbabilityMaxPercent: number;
  windSpeedMaxKmh: number;
}

export interface WeatherWarning {
  severity: 'info' | 'advisory' | 'warning';
  title: string;
  detail: string;
  date?: string;
}

export interface WeatherReport {
  provider: string;
  geocodingProvider?: string;
  locationLabel: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timezone: string;
  forecastPeriod: {
    startDate: string;
    endDate: string;
    days: number;
  };
  lastUpdatedAt: string;
  current: WeatherCurrent;
  daily: WeatherDailyForecast[];
  warnings: WeatherWarning[];
  isDemoData?: boolean;
}

export interface IrrigationFactor {
  factor: string;
  observedValue: string;
  impact: string;
}

export interface IrrigationAdviceResult {
  id: string;
  language: LanguageCode;
  actionStatus: 'postpone_rain' | 'irrigate_cautiously' | 'inspect_field_first' | 'conserve_water';
  headline: string;
  summary: string;
  recommendations: string[];
  conservationMethods: string[];
  factors: IrrigationFactor[];
  uncertainties: string[];
  soilMoistureStatus: 'provided' | 'not_provided';
  weatherUsed: {
    available: boolean;
    provider?: string;
    lastUpdatedAt?: string;
    locationLabel?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
    locationSource?:
      | 'explicit_coordinates'
      | 'explicit_location'
      | 'farmer_coordinates'
      | 'farmer_profile';
    currentTempC?: number;
    next24hRainProbPercent?: number;
    next48hRainMm?: number;
    note?: string;
  };
  disclaimer: string;
  createdAt: string;
}

export interface CropAnalysisResult {
  id: string;
  language: LanguageCode;
  crop: string;
  cropStage?: string;
  imageAnalyzed: boolean;
  imageMimeType?: string;
  possibleConditions: string[];
  visibleSymptoms: string[];
  confidenceLevel: 'low' | 'moderate' | 'unavailable';
  uncertaintyNote: string;
  preventiveMeasures: string[];
  expertReferral: string;
  safetyDisclaimer: string;
  isDemoData?: boolean;
  createdAt: string;
}

export interface CropReportDTO {
  id: string;
  farmerId: string;
  crop: string;
  cropStage?: string;
  language?: LanguageCode;
  symptoms: string[];
  notes?: string;
  imageAnalyzed: boolean;
  imageMimeType?: string;
  possibleConditions: string[];
  confidenceLevel: 'low' | 'moderate' | 'unavailable';
  uncertaintyNote?: string;
  preventiveMeasures: string[];
  expertReferral?: string;
  triageSummary: string;
  safetyNotice: string;
  mode: DataMode;
  source: string;
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface CropReportHistoryData {
  farmerId: string;
  reports: CropReportDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface MarketPriceRecord {
  commodity: string;
  canonicalCommodity?: string;
  variety: string;
  grade: string;
  state: string;
  district: string;
  market: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number | null;
  unit: string;
  arrivalDate: string;
  source?: string;
  fetchedAt?: string;
  isDemoData?: boolean;
}

export interface MarketComparisonSummary {
  marketCount: number;
  lowestMinPrice?: { market: string; district: string; price: number };
  highestModalPrice?: { market: string; district: string; price: number };
  averageModalPrice?: number;
}

export interface MarketPricesResponseData {
  providerStatus: 'live' | 'credentials_unavailable' | 'demo_mode' | 'upstream_unavailable';
  providerName: string;
  resourceId: string;
  lastUpdatedAt: string;
  filtersApplied: {
    commodity?: string;
    state?: string;
    district?: string;
  };
  comparison: MarketComparisonSummary;
  records: MarketPriceRecord[];
  isDemoData: boolean;
}

export interface MarketTrendPoint {
  date: string;
  avgModalPrice: number;
}

export interface MarketPriceTrend {
  available: boolean;
  direction: 'up' | 'down' | 'stable' | 'insufficient_data';
  pointCount: number;
  firstDate?: string;
  lastDate?: string;
  firstModalPrice?: number;
  lastModalPrice?: number;
  changePercent?: number;
  dailySeries?: MarketTrendPoint[];
  reason?: string;
}

export interface MarketHistoryResponseData {
  filtersApplied: {
    commodity?: string;
    state?: string;
    district?: string;
    fromDate?: string;
    toDate?: string;
  };
  records: MarketPriceRecord[];
  trend: MarketPriceTrend;
  isDemoData: boolean;
}

export interface SchemeCatalogueItem {
  id: string;
  code: string;
  schemeName: string;
  category:
    | 'Income Support'
    | 'Crop Insurance'
    | 'Irrigation'
    | 'Credit'
    | 'Soil Health'
    | 'Social Security & Insurance';
  level: 'central' | 'state';
  stateApplicability: string;
  description: string;
  eligibilityCriteria: string[];
  benefits: string[];
  requiredDocuments: string[];
  applicationProcess: string[];
  officialSourceUrl: string;
  lastVerifiedDate: string;
}

export interface ProsperityIdea {
  id: string;
  title: string;
  category:
    | 'Agricultural Waste Utilization'
    | 'Small-Scale Food Processing'
    | 'Value-Added Agricultural Product'
    | 'Local Rural Enterprise';
  summary: string;
  requiredResources: string[];
  basicPlanningSteps: string[];
  suggestedPresetCostsInr: {
    setupEquipmentCostInr: number;
    monthlyRawMaterialCostInr: number;
    monthlyLaborAndUtilityCostInr: number;
    monthlyPackagingAndTransportInr: number;
    estimatedMonthlyUnits: number;
    estimatedSellingPricePerUnitInr: number;
    unitLabel: string;
  };
  supportAndComplianceNotes: string[];
  riskNotes: string[];
  estimatedMinimumSetupInr?: number;
  budgetSuitability?: 'within_budget' | 'requires_additional_capital';
  budgetNote?: string;
  isDemoData?: boolean;
}

export interface ProsperityEstimateResult {
  ideaTitle: string;
  isEstimate: true;
  label: 'ESTIMATE ONLY';
  inputs: {
    setupEquipmentCostInr: number;
    workingCapitalBufferInr: number;
    monthlyRawMaterialCostInr: number;
    monthlyLaborAndUtilityCostInr: number;
    monthlyPackagingAndTransportInr: number;
    estimatedMonthlyUnits: number;
    estimatedSellingPricePerUnitInr: number;
  };
  outputs: {
    estimatedSetupCostInr: number;
    estimatedMonthlyRecurringCostInr: number;
    estimatedMonthlyRevenueInr: number;
    estimatedMonthlyNetMarginInr: number;
    estimatedBreakEvenMonths: number | null;
    marginStatus: 'positive_estimate' | 'break_even_estimate' | 'negative_estimate';
    workingCapitalPercentOfSetup?: number;
  };
  calculationNotes: string[];
  assumptions?: string[];
  disclaimer: string;
  calculatedAt: string;
}

export interface SavedProsperityRecommendationDTO {
  id: string;
  farmerId: string;
  module: 'gram-udyam';
  recordType: 'idea_set' | 'business_plan' | 'cost_estimate';
  language: LanguageCode;
  title: string;
  summary: string;
  actionItems: string[];
  locationUsed?: string;
  budgetInr?: number;
  mode: DataMode;
  source: string;
  disclaimer?: string;
  estimate?: ProsperityEstimateResult;
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}
