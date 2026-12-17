import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { Recommendation } from '../models';
import type { DataMode, IrrigationAdviceResult, WeatherReport } from '../types';
import type { WaterAdviceInput } from '../validators/weatherWaterValidators';
import { getFarmerProfileById } from './farmerService';
import { evaluateIrrigationAdvice } from './irrigationEngine';
import { getWeatherForecast, type WeatherLocationSource } from './weatherService';

export async function generateWaterAdvice(input: WaterAdviceInput): Promise<{
  data: IrrigationAdviceResult;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer: string;
}> {
  let weather: WeatherReport | null = null;
  let weatherMode: DataMode = env.DEMO_MODE === 'true' ? 'demo' : 'live';
  let weatherNote: string | undefined;
  let locationSource: IrrigationAdviceResult['weatherUsed']['locationSource'];

  let resolvedFarmerId: string | undefined;
  let farmerHasWeatherLocation = false;
  if (input.farmerId) {
    try {
      const profileRes = await getFarmerProfileById(input.farmerId);
      const profile = profileRes.data;
      resolvedFarmerId = profile.id;
      farmerHasWeatherLocation = Boolean(
        profile.coordinates ||
          profile.village?.trim() ||
          profile.district?.trim() ||
          profile.state?.trim()
      );
    } catch {
      resolvedFarmerId = undefined;
    }
  }

  const hasExplicitLocation =
    (input.latitude !== undefined && input.longitude !== undefined) ||
    Boolean(
      input.location?.trim() ||
        input.village?.trim() ||
        input.district?.trim() ||
        input.state?.trim()
    );

  const hasAnyLocation = hasExplicitLocation || farmerHasWeatherLocation;

  if (hasAnyLocation) {
    try {
      const weatherRes = await getWeatherForecast({
        farmerId: resolvedFarmerId,
        latitude: input.latitude,
        longitude: input.longitude,
        location: input.location,
        village: input.village,
        district: input.district,
        state: input.state,
        locationMode: input.locationMode,
      });
      weather = weatherRes.data;
      weatherMode = weatherRes.mode;
      const mappedSource: WeatherLocationSource = weatherRes.locationSource;
      if (mappedSource !== 'demo_default') {
        locationSource = mappedSource;
      }
    } catch (err) {
      if (
        err instanceof AppError &&
        (err.statusCode === 400 ||
          err.statusCode === 404 ||
          err.code === 'LOCATION_NOT_FOUND' ||
          err.code === 'INVALID_LOCATION' ||
          err.code === 'WEATHER_LOCATION_REQUIRED')
      ) {
        throw err;
      }
      weather = null;
      weatherNote =
        err instanceof Error
          ? `Weather lookup failed (${err.message}). Advice generated without live forecast.`
          : 'Weather lookup failed. Advice generated without live forecast.';
    }
  } else {
    weatherNote = 'No coordinates or village/district provided for weather lookup.';
  }

  const advice = evaluateIrrigationAdvice({
    crop: input.crop,
    cropStage: input.cropStage,
    soilType: input.soilType,
    irrigationMethod: input.irrigationMethod,
    soilMoisturePercent: input.soilMoisturePercent,
    waterScarcity: input.waterScarcity,
    language: input.language,
    weather,
    locationSource,
    weatherNote,
  });

  let persisted = false;
  const dbConnected = getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
  if (dbConnected && resolvedFarmerId && mongoose.isValidObjectId(resolvedFarmerId)) {
    await Recommendation.create({
      farmerId: resolvedFarmerId,
      module: 'jal-advisor',
      language: input.language,
      title: advice.headline,
      summary: advice.summary,
      actionItems: [...advice.recommendations, ...advice.conservationMethods],
      mode: weatherMode,
      source: weather?.provider
        ? `JalAdvisor Rule Engine + ${weather.provider}`
        : 'JalAdvisor Transparent Rule Engine',
      disclaimer: advice.disclaimer,
    });
    persisted = true;
  }

  const source = weather
    ? `JalAdvisor Transparent Rule Engine + ${weather.provider}`
    : 'JalAdvisor Transparent Rule Engine (Weather Unavailable)';

  return {
    data: advice,
    mode: weatherMode,
    source,
    persisted,
    disclaimer: advice.disclaimer,
  };
}
