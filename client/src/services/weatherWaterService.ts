import { apiClient } from './api';
import type {
  ApiResponse,
  IrrigationAdviceResult,
  LanguageCode,
  WeatherReport,
} from '../types';

export interface WeatherQueryParams {
  farmerId?: string;
  latitude?: number;
  longitude?: number;
  location?: string;
  village?: string;
  district?: string;
  state?: string;
  locationMode?: 'profile' | 'custom';
  demo?: boolean;
}

export async function fetchWeatherForecast(
  params: WeatherQueryParams
): Promise<ApiResponse<WeatherReport>> {
  const search = new URLSearchParams();
  if (params.farmerId) search.set('farmerId', params.farmerId);
  if (params.latitude !== undefined && params.longitude !== undefined) {
    search.set('latitude', String(params.latitude));
    search.set('longitude', String(params.longitude));
  }
  if (params.location) search.set('location', params.location);
  if (params.village) search.set('village', params.village);
  if (params.district) search.set('district', params.district);
  if (params.state) search.set('state', params.state);
  if (params.locationMode) search.set('locationMode', params.locationMode);
  if (params.demo) search.set('demo', 'true');

  return apiClient.get<WeatherReport>(`/weather?${search.toString()}`, {
    timeoutMs: 15000,
  });
}

export interface WaterAdviceRequestPayload {
  farmerId?: string;
  crop: string;
  cropStage: string;
  soilType: string;
  irrigationMethod: string;
  soilMoisturePercent?: number;
  waterScarcity?: boolean;
  latitude?: number;
  longitude?: number;
  location?: string;
  village?: string;
  district?: string;
  state?: string;
  locationMode?: 'profile' | 'custom';
  language: LanguageCode;
}

export async function requestWaterAdvice(
  payload: WaterAdviceRequestPayload
): Promise<ApiResponse<IrrigationAdviceResult>> {
  return apiClient.post<IrrigationAdviceResult>('/water/advice', payload, {
    timeoutMs: 20000,
  });
}
