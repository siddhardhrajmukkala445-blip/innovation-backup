import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateIrrigationAdvice } from '../services/irrigationEngine';
import type { WeatherReport } from '../types';

function makeWeather(overrides: {
  tempC?: number;
  maxTempC?: number;
  rainProb?: number;
  rainMmDay0?: number;
  rainMmDay1?: number;
}): WeatherReport {
  return {
    provider: 'Open-Meteo Test Fixture',
    locationLabel: 'Guntur, Andhra Pradesh',
    coordinates: { latitude: 16.3, longitude: 80.43 },
    timezone: 'Asia/Kolkata',
    forecastPeriod: { startDate: '2026-12-09', endDate: '2026-12-15', days: 7 },
    lastUpdatedAt: '2026-12-09T10:00:00.000Z',
    current: {
      temperatureC: overrides.tempC ?? 30,
      humidityPercent: 60,
      precipitationMm: 0,
      windSpeedKmh: 10,
      windDirectionDeg: 120,
      weatherCode: 2,
      conditionLabel: 'Partly cloudy',
      observedAt: '2026-12-09T10:00:00.000Z',
    },
    daily: [
      {
        date: '2026-12-09',
        weatherCode: 2,
        conditionLabel: 'Partly cloudy',
        tempMinC: 22,
        tempMaxC: overrides.maxTempC ?? 32,
        precipitationSumMm: overrides.rainMmDay0 ?? 0,
        precipitationProbabilityMaxPercent: overrides.rainProb ?? 15,
        windSpeedMaxKmh: 12,
      },
      {
        date: '2026-12-10',
        weatherCode: 2,
        conditionLabel: 'Partly cloudy',
        tempMinC: 22,
        tempMaxC: overrides.maxTempC ?? 32,
        precipitationSumMm: overrides.rainMmDay1 ?? 0,
        precipitationProbabilityMaxPercent: overrides.rainProb ?? 15,
        windSpeedMaxKmh: 12,
      },
    ],
    warnings: [],
  };
}

test('postpones irrigation when high rain probability or 48h rainfall is expected', () => {
  const result = evaluateIrrigationAdvice({
    crop: 'Cotton',
    cropStage: 'Flowering',
    soilType: 'Black Cotton',
    irrigationMethod: 'Flood / Furrow',
    language: 'en',
    weather: makeWeather({ rainProb: 80, rainMmDay0: 18, rainMmDay1: 6 }),
  });

  assert.equal(result.actionStatus, 'postpone_rain');
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('postpon')));
  assert.equal(result.soilMoistureStatus, 'not_provided');
  assert.ok(result.factors.some((f) => f.factor.includes('Expected Rainfall')));
});

test('never invents soil moisture and asks farmer to inspect field when omitted', () => {
  const result = evaluateIrrigationAdvice({
    crop: 'Groundnut',
    cropStage: 'Vegetative',
    soilType: 'Red Soil',
    irrigationMethod: 'Drip Irrigation',
    language: 'te',
    weather: makeWeather({ tempC: 31, maxTempC: 33, rainProb: 10 }),
  });

  assert.equal(result.soilMoistureStatus, 'not_provided');
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('inspect root-zone soil')));
  assert.ok(result.uncertainties.some((u) => u.toLowerCase().includes('not provided')));
});

test('flags high temperature and recommends early morning / late evening irrigation', () => {
  const result = evaluateIrrigationAdvice({
    crop: 'Chilli',
    cropStage: 'Flowering',
    soilType: 'Loamy',
    irrigationMethod: 'Drip Irrigation',
    soilMoisturePercent: 30,
    language: 'en',
    weather: makeWeather({ tempC: 38, maxTempC: 40, rainProb: 5 }),
  });

  assert.equal(result.soilMoistureStatus, 'provided');
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('morning or late evening')));
  assert.ok(result.factors.some((f) => f.factor === 'Temperature' && f.observedValue.includes('40')));
});

test('prioritizes water conservation methods when water scarcity is reported', () => {
  const result = evaluateIrrigationAdvice({
    crop: 'Paddy',
    cropStage: 'Vegetative',
    soilType: 'Alluvial',
    irrigationMethod: 'Canal / Borewell',
    waterScarcity: true,
    language: 'en',
    weather: makeWeather({ tempC: 33, maxTempC: 34, rainProb: 10 }),
  });

  assert.equal(result.actionStatus, 'conserve_water');
  assert.ok(
    result.conservationMethods.some((c) => c.toLowerCase().includes('alternate wetting and drying'))
  );
  assert.ok(result.conservationMethods.some((c) => c.toLowerCase().includes('mulch')));
  assert.ok(result.disclaimer.toLowerCase().includes('no measured water savings'));
});
