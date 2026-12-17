import { apiClient } from './api';
import type { ApiResponse, HealthStatusData } from '../types';

export async function fetchHealthStatus(): Promise<ApiResponse<HealthStatusData>> {
  return apiClient.get<HealthStatusData>('/health');
}
