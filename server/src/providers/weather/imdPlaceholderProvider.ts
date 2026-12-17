import { AppError } from '../../middleware/errorHandler';
import type { WeatherReport } from '../../types';
import type { WeatherLookupInput, WeatherProvider } from './weatherProvider';

/**
 * Placeholder adapter for future India Meteorological Department (IMD) integration.
 * Allows switching or blending weather providers via the WeatherProvider interface.
 */
export class ImdWeatherProvider implements WeatherProvider {
  public readonly id = 'imd';
  public readonly displayName = 'India Meteorological Department (IMD)';

  isAvailable(): boolean {
    return false;
  }

  async fetchForecast(_input: WeatherLookupInput): Promise<WeatherReport> {
    throw new AppError(
      'IMD weather provider is not yet configured. Using Open-Meteo as the active provider.',
      501,
      'IMD_PROVIDER_NOT_CONFIGURED'
    );
  }
}
