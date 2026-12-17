import type { WeatherReport } from '../../types';

export interface WeatherLookupInput {
  latitude?: number;
  longitude?: number;
  locationQuery?: string;
  village?: string;
  district?: string;
  state?: string;
}

export interface ResolvedCoordinates {
  latitude: number;
  longitude: number;
  locationLabel: string;
  geocodingProvider?: string;
}

export interface WeatherProvider {
  readonly id: string;
  readonly displayName: string;
  isAvailable(): boolean;
  fetchForecast(input: WeatherLookupInput): Promise<WeatherReport>;
}
