import { apiClient } from './api';
import type {
  ApiResponse,
  LanguageCode,
  ProsperityEstimateResult,
  ProsperityIdea,
  SavedProsperityRecommendationDTO,
} from '../types';

export interface ProsperityIdeasRequest {
  farmerId?: string;
  resources: string[];
  budgetInr: number;
  location: string;
  locationSource?: 'farmer_profile' | 'custom_input';
  interests: string[];
  language: LanguageCode;
}

export async function fetchProsperityIdeas(payload: ProsperityIdeasRequest): Promise<
  ApiResponse<{
    ideas: ProsperityIdea[];
    location: string;
    locationUsed: string;
    locationSource: 'farmer_profile' | 'custom_input';
    budgetInr: number;
    savedRecordId?: string;
  }>
> {
  return apiClient.post('/prosperity/ideas', payload, { timeoutMs: 30000 });
}

export interface ProsperityEstimateRequest {
  farmerId?: string;
  language?: LanguageCode;
  saveToHistory?: boolean;
  locationUsed?: string;
  ideaTitle: string;
  setupEquipmentCostInr: number;
  workingCapitalBufferInr: number;
  monthlyRawMaterialCostInr: number;
  monthlyLaborAndUtilityCostInr: number;
  monthlyPackagingAndTransportInr: number;
  estimatedMonthlyUnits: number;
  estimatedSellingPricePerUnitInr: number;
}

export async function calculateProsperityEstimateApi(
  payload: ProsperityEstimateRequest
): Promise<ApiResponse<ProsperityEstimateResult>> {
  return apiClient.post<ProsperityEstimateResult>('/prosperity/estimate', payload);
}

export interface SaveProsperityRecommendationRequest {
  farmerId: string;
  recordType: 'idea_set' | 'business_plan' | 'cost_estimate';
  language: LanguageCode;
  title: string;
  summary: string;
  actionItems: string[];
  locationUsed?: string;
  budgetInr?: number;
  estimate?: ProsperityEstimateResult;
}

export async function saveProsperityRecommendationApi(
  payload: SaveProsperityRecommendationRequest
): Promise<ApiResponse<SavedProsperityRecommendationDTO>> {
  return apiClient.post<SavedProsperityRecommendationDTO>(
    '/prosperity/recommendations',
    payload
  );
}

export async function fetchProsperityRecommendations(
  farmerId: string,
  limit = 10
): Promise<
  ApiResponse<{
    farmerId: string;
    recommendations: SavedProsperityRecommendationDTO[];
    total: number;
  }>
> {
  return apiClient.get(
    `/prosperity/recommendations/${encodeURIComponent(farmerId)}?limit=${limit}`
  );
}
