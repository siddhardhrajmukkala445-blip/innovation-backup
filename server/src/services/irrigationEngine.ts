import crypto from 'crypto';
import type {
  IrrigationAdviceResult,
  IrrigationFactor,
  LanguageCode,
  WeatherReport,
} from '../types';

export interface IrrigationEngineInput {
  crop: string;
  cropStage: string;
  soilType: string;
  irrigationMethod: string;
  soilMoisturePercent?: number;
  waterScarcity?: boolean;
  language: LanguageCode;
  weather?: WeatherReport | null;
  locationSource?: IrrigationAdviceResult['weatherUsed']['locationSource'];
  weatherNote?: string;
}

const SENSITIVE_STAGES = [
  'flowering',
  'grain',
  'pod',
  'filling',
  'nursery',
  'sowing',
  'crown root',
  'panicle',
  'tasseling',
];

const MATURITY_STAGES = ['maturity', 'harvest', 'ripening'];

export function evaluateIrrigationAdvice(
  input: IrrigationEngineInput
): IrrigationAdviceResult {
  const factors: IrrigationFactor[] = [];
  const recommendations: string[] = [];
  const conservationMethods: string[] = [];
  const uncertainties: string[] = [];

  const stageLower = input.cropStage.toLowerCase();
  const soilLower = input.soilType.toLowerCase();
  const methodLower = input.irrigationMethod.toLowerCase();
  const cropLower = input.crop.toLowerCase();

  const hasMoisture = input.soilMoisturePercent !== undefined;
  const moistureVal = input.soilMoisturePercent;

  // 1. Soil moisture evaluation (NEVER invent readings)
  if (!hasMoisture) {
    factors.push({
      factor: 'Soil Moisture',
      observedValue: 'Not provided by farmer',
      impact: 'Field inspection required before irrigating; no soil moisture reading was assumed.',
    });
    recommendations.push(
      'Inspect root-zone soil at 10–15 cm depth by hand before turning on irrigation. If soil sticks together in a moist ball, delay watering.'
    );
    uncertainties.push(
      'Soil moisture percentage was not provided, so readiness must be confirmed physically in the field.'
    );
  } else if (moistureVal !== undefined && moistureVal >= 65) {
    factors.push({
      factor: 'Soil Moisture (Farmer Input)',
      observedValue: `${moistureVal}%`,
      impact: 'Root-zone moisture appears adequate/high; avoid unnecessary irrigation to prevent waterlogging.',
    });
    recommendations.push(
      `Measured soil moisture is ${moistureVal}%. Hold irrigation and re-check soil condition in 2–3 days.`
    );
  } else if (moistureVal !== undefined && moistureVal < 35) {
    factors.push({
      factor: 'Soil Moisture (Farmer Input)',
      observedValue: `${moistureVal}%`,
      impact: 'Low measured moisture indicates potential crop stress if no rain arrives soon.',
    });
    recommendations.push(
      `Measured soil moisture is low (${moistureVal}%). Check crop turgor/wilting and plan timely light irrigation if rain is not expected.`
    );
  } else if (moistureVal !== undefined) {
    factors.push({
      factor: 'Soil Moisture (Farmer Input)',
      observedValue: `${moistureVal}%`,
      impact: 'Moderate moisture level; combine with forecast and crop stage before irrigating.',
    });
  }

  // 2. Weather & Rainfall evaluation
  let rainExpected = false;
  let highTemp = false;
  let next24hRainProb: number | undefined;
  let next48hRainMm: number | undefined;

  if (input.weather) {
    const day0 = input.weather.daily[0];
    const day1 = input.weather.daily[1];
    next24hRainProb = day0?.precipitationProbabilityMaxPercent ?? 0;
    next48hRainMm = Number(
      ((day0?.precipitationSumMm ?? 0) + (day1?.precipitationSumMm ?? 0)).toFixed(1)
    );
    const peakTempC = Math.max(
      input.weather.current.temperatureC,
      day0?.tempMaxC ?? input.weather.current.temperatureC
    );

    rainExpected = next24hRainProb >= 60 || next48hRainMm >= 10;
    highTemp = peakTempC >= 36;

    factors.push({
      factor: 'Expected Rainfall (48h)',
      observedValue: `${next24hRainProb}% rain probability (${next48hRainMm} mm in 48h)`,
      impact: rainExpected
        ? 'Significant rain likelihood — assess postponing irrigation to avoid runoff and waterlogging.'
        : 'Low short-term rainfall expectation — crop relies on existing soil moisture or scheduled irrigation.',
    });

    factors.push({
      factor: 'Temperature',
      observedValue: `Current ${input.weather.current.temperatureC}°C (Peak ${peakTempC}°C)`,
      impact: highTemp
        ? 'High temperature increases evapotranspiration and crop water demand.'
        : 'Moderate temperature keeps daily evaporation pressure manageable.',
    });

    if (rainExpected) {
      recommendations.push(
        `Rain is forecast (${next24hRainProb}% probability, ~${next48hRainMm} mm over 48 hours). Assess postponing scheduled irrigation, clear field drainage channels, and verify actual rainfall received before watering.`
      );
    }

    if (highTemp) {
      recommendations.push(
        `High temperature (~${peakTempC}°C) is expected. Check leaves during afternoon for heat stress/curling and prefer early morning or late evening irrigation to reduce evaporation loss.`
      );
    }
  } else {
    factors.push({
      factor: 'Local Weather Forecast',
      observedValue: 'Unavailable',
      impact: 'Rainfall and heat effects could not be verified from weather feed.',
    });
    uncertainties.push(
      input.weatherNote ||
        'Live weather data was unavailable for this location. Check local sky/forecast before scheduling irrigation.'
    );
  }

  // 3. Crop & Stage factor
  const isSensitiveStage = SENSITIVE_STAGES.some((kw) => stageLower.includes(kw));
  const isMaturityStage = MATURITY_STAGES.some((kw) => stageLower.includes(kw));

  factors.push({
    factor: 'Crop & Growth Stage',
    observedValue: `${input.crop} — ${input.cropStage}`,
    impact: isMaturityStage
      ? 'At maturity/ripening, excess water can delay harvest or cause lodging.'
      : isSensitiveStage
        ? 'Moisture-sensitive stage; avoid prolonged dry stress while preventing waterlogging.'
        : 'Standard vegetative growth water care applies.',
  });

  if (isMaturityStage) {
    recommendations.push(
      `${input.crop} is in ${input.cropStage}. Gradually reduce standing water/irrigation frequency unless soil cracks or plants show severe stress.`
    );
  } else if (isSensitiveStage && !rainExpected) {
    recommendations.push(
      `${input.crop} (${input.cropStage}) is sensitive to moisture stress. Avoid letting the root zone dry out completely.`
    );
  }

  // 4. Soil Type factor
  const isFastDraining = soilLower.includes('sandy') || soilLower.includes('red');
  const isHeavyClay = soilLower.includes('black') || soilLower.includes('clay');

  factors.push({
    factor: 'Soil Type',
    observedValue: input.soilType,
    impact: isFastDraining
      ? 'Drains quickly with lower water retention; prefers shorter, well-timed applications rather than heavy flooding.'
      : isHeavyClay
        ? 'Holds moisture longer and drains slowly; prone to waterlogging if irrigated before rain.'
        : 'Balanced drainage and moisture retention.',
  });

  // 5. Irrigation Method & Water Scarcity conservation guidance
  const isWaterScarcity = Boolean(input.waterScarcity);
  const isFloodOrRainfed =
    methodLower.includes('flood') || methodLower.includes('furrow') || methodLower.includes('rainfed');

  factors.push({
    factor: 'Irrigation Method & Water Availability',
    observedValue: `${input.irrigationMethod}${isWaterScarcity ? ' (Water Scarcity Reported)' : ''}`,
    impact: isWaterScarcity
      ? 'Water conservation practices should be prioritized to protect yield.'
      : isFloodOrRainfed
        ? 'Surface/rainfed systems lose more water to evaporation/runoff; conservation practices help retain soil moisture.'
        : 'Pressurized micro-irrigation supports targeted root-zone delivery.',
  });

  if (isWaterScarcity || isFloodOrRainfed || highTemp) {
    conservationMethods.push(
      'Apply organic crop-residue mulch between rows to reduce surface soil evaporation and soil heating.'
    );
    if (cropLower.includes('paddy') || cropLower.includes('rice')) {
      conservationMethods.push(
        'For paddy, consider Alternate Wetting and Drying (AWD) during vegetative stages where local bunds allow, avoiding continuous deep standing water.'
      );
    } else if (methodLower.includes('flood') || methodLower.includes('furrow')) {
      conservationMethods.push(
        'Use alternate-furrow irrigation or level field bunds to reduce runoff when water is limited.'
      );
    }
    if (!methodLower.includes('drip') && !methodLower.includes('sprinkler')) {
      conservationMethods.push(
        'Check SchemeMitra (PMKSY Per Drop More Crop) for eligible micro-irrigation (drip/sprinkler) support in your state.'
      );
    }
    conservationMethods.push(
      'Maintain field bunds and farm ponds to capture rainwater runoff during showers.'
    );
  } else {
    conservationMethods.push(
      'Maintain drip/sprinkler lines for leaks and irrigate during early morning or evening hours to limit evaporation.'
    );
  }

  uncertainties.push(
    'Exact irrigation volume (liters/mm) is not calculated because site-specific soil depth, crop coefficient, and pump discharge data are not validated here.'
  );

  let actionStatus: IrrigationAdviceResult['actionStatus'] = 'inspect_field_first';
  let headline = 'Inspect Field Soil Before Scheduling Irrigation';

  if (rainExpected) {
    actionStatus = 'postpone_rain';
    headline = 'Assess Postponing Irrigation — Rain Expected';
  } else if (isWaterScarcity) {
    actionStatus = 'conserve_water';
    headline = 'Prioritize Water Conservation & Targeted Care';
  } else if (hasMoisture && moistureVal !== undefined && moistureVal < 35) {
    actionStatus = 'irrigate_cautiously';
    headline = 'Low Soil Moisture — Plan Careful Irrigation';
  } else if (highTemp) {
    actionStatus = 'irrigate_cautiously';
    headline = 'High Temperature — Check Crop Stress & Irrigate in Cool Hours';
  }

  const summaryParts = [
    `Evaluation for ${input.crop} (${input.cropStage}) on ${input.soilType} using ${input.irrigationMethod}.`,
    rainExpected
      ? 'Upcoming rainfall forecast suggests checking whether irrigation can be postponed.'
      : undefined,
    !hasMoisture
      ? 'No soil moisture value was provided; confirm root-zone moisture manually before watering.'
      : undefined,
  ].filter(Boolean);

  return {
    id: `jal-${crypto.randomUUID().slice(0, 8)}`,
    language: input.language,
    actionStatus,
    headline,
    summary: summaryParts.join(' '),
    recommendations,
    conservationMethods,
    factors,
    uncertainties,
    soilMoistureStatus: hasMoisture ? 'provided' : 'not_provided',
    weatherUsed: input.weather
      ? {
          available: true,
          provider: input.weather.provider,
          lastUpdatedAt: input.weather.lastUpdatedAt,
          locationLabel: input.weather.locationLabel,
          coordinates: input.weather.coordinates,
          ...(input.locationSource ? { locationSource: input.locationSource } : {}),
          currentTempC: input.weather.current.temperatureC,
          next24hRainProbPercent: next24hRainProb,
          next48hRainMm,
        }
      : {
          available: false,
          note: input.weatherNote || 'Weather forecast unavailable.',
        },
    disclaimer:
      'Transparent Advisory Only: No soil moisture reading was invented, no precise water volume (liters/mm) is calculated without validated field parameters, and no measured water savings percentage is claimed.',
    createdAt: new Date().toISOString(),
  };
}
