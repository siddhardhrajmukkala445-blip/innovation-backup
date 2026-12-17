import { apiClient } from './api';
import type {
  ApiResponse,
  CropAnalysisResult,
  CropReportHistoryData,
  LanguageCode,
  MarketHistoryResponseData,
  MarketPricesResponseData,
  SchemeCatalogueItem,
} from '../types';

export async function analyzeCropHealth(params: {
  farmerId?: string;
  crop: string;
  cropStage?: string;
  symptoms: string[];
  notes?: string;
  language: LanguageCode;
  imageFile?: File | null;
}): Promise<ApiResponse<CropAnalysisResult>> {
  const formData = new FormData();
  if (params.farmerId) formData.append('farmerId', params.farmerId);
  formData.append('crop', params.crop);
  if (params.cropStage) formData.append('cropStage', params.cropStage);
  if (params.symptoms.length > 0) {
    formData.append('symptoms', JSON.stringify(params.symptoms));
  }
  if (params.notes?.trim()) formData.append('notes', params.notes.trim());
  formData.append('language', params.language);
  if (params.imageFile) {
    formData.append('image', params.imageFile);
  }

  return apiClient.upload<CropAnalysisResult>('/crop/analyze', formData, {
    timeoutMs: 35000,
  });
}

export async function fetchCropReports(params: {
  farmerId: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<CropReportHistoryData>> {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  const query = search.toString();
  const suffix = query ? `?${query}` : '';

  return apiClient.get<CropReportHistoryData>(
    `/crop/reports/${encodeURIComponent(params.farmerId)}${suffix}`,
    {
      timeoutMs: 15000,
    }
  );
}

export interface MarketPricesQueryParams {
  commodity?: string;
  state?: string;
  district?: string;
  limit?: number;
  demo?: boolean;
}

export async function fetchMarketPrices(
  params: MarketPricesQueryParams
): Promise<ApiResponse<MarketPricesResponseData>> {
  const search = new URLSearchParams();
  if (params.commodity?.trim()) search.set('commodity', params.commodity.trim());
  if (params.state?.trim()) search.set('state', params.state.trim());
  if (params.district?.trim()) search.set('district', params.district.trim());
  if (params.limit) search.set('limit', String(params.limit));
  if (params.demo) search.set('demo', 'true');

  return apiClient.get<MarketPricesResponseData>(`/market/prices?${search.toString()}`, {
    timeoutMs: 15000,
  });
}

export interface MarketHistoryQueryParams {
  commodity?: string;
  state?: string;
  district?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}

export async function fetchMarketHistory(
  params: MarketHistoryQueryParams
): Promise<ApiResponse<MarketHistoryResponseData>> {
  const search = new URLSearchParams();
  if (params.commodity?.trim()) search.set('commodity', params.commodity.trim());
  if (params.state?.trim()) search.set('state', params.state.trim());
  if (params.district?.trim()) search.set('district', params.district.trim());
  if (params.fromDate?.trim()) search.set('fromDate', params.fromDate.trim());
  if (params.toDate?.trim()) search.set('toDate', params.toDate.trim());
  if (params.limit) search.set('limit', String(params.limit));

  const query = search.toString();
  return apiClient.get<MarketHistoryResponseData>(
    `/market/history${query ? `?${query}` : ''}`,
    {
      timeoutMs: 15000,
    }
  );
}

export interface SchemesQueryParams {
  q?: string;
  category?: string;
  state?: string;
  level?: 'central' | 'state';
}

export async function fetchSchemesList(params: SchemesQueryParams): Promise<
  ApiResponse<{
    schemes: SchemeCatalogueItem[];
    total: number;
    categories: string[];
    states?: string[];
  }>
> {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.category?.trim()) search.set('category', params.category.trim());
  if (params.state?.trim()) search.set('state', params.state.trim());
  if (params.level) search.set('level', params.level);

  return apiClient.get(`/schemes?${search.toString()}`);
}

export async function fetchSchemeById(id: string): Promise<ApiResponse<SchemeCatalogueItem>> {
  return apiClient.get<SchemeCatalogueItem>(`/schemes/${encodeURIComponent(id)}`);
}
