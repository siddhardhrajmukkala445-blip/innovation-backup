import type { Request, Response } from 'express';
import { getWeatherForecast } from '../services/weatherService';
import { sendSuccess } from '../utils/apiResponse';
import type { WeatherQueryInput } from '../validators/weatherWaterValidators';

export async function getWeather(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as WeatherQueryInput;
  const result = await getWeatherForecast({
    farmerId: query.farmerId,
    latitude: query.latitude,
    longitude: query.longitude,
    location: query.location,
    village: query.village,
    district: query.district,
    state: query.state,
    locationMode: query.locationMode,
    provider: query.provider,
    forceDemo: query.demo === 'true',
  });

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
