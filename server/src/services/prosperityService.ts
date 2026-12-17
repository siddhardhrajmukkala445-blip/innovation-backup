import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  DEMO_PERSISTENCE_DISCLAIMER,
  DEMO_PERSISTENCE_SOURCE,
  demoPersistenceAdapter,
} from '../adapters/demoPersistenceAdapter';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { FarmerProfile, Recommendation, type IRecommendation } from '../models';
import type {
  DataMode,
  ProsperityEstimateResult,
  ProsperityIdea,
  SavedProsperityRecommendationDTO,
} from '../types';
import type {
  ProsperityEstimateInput,
  ProsperityIdeasInput,
  ProsperityRecommendationsQuery,
  ProsperitySaveRecommendationInput,
} from '../validators/moduleValidators';
import {
  generateProsperityIdeasWithGemini,
  isGeminiLiveEnabled,
} from './geminiService';
import {
  calculateProsperityEstimate,
  DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT,
} from './prosperityEstimator';

function isLiveDatabaseActive(): boolean {
  return getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
}

function buildPresetCosts(
  budgetInr: number,
  unitLabel: string
): ProsperityIdea['suggestedPresetCostsInr'] {
  const safeBudget = Math.max(5000, Math.round(budgetInr));
  const setup = Math.round(safeBudget * 0.65);
  const rawMaterial = Math.round(safeBudget * 0.18);
  const labor = Math.round(safeBudget * 0.12);
  const packaging = Math.round(safeBudget * 0.05);
  const units = 200;
  const pricePerUnit = Math.max(
    25,
    Math.round(((rawMaterial + labor + packaging) * 1.25) / units)
  );

  return {
    setupEquipmentCostInr: setup,
    monthlyRawMaterialCostInr: rawMaterial,
    monthlyLaborAndUtilityCostInr: labor,
    monthlyPackagingAndTransportInr: packaging,
    estimatedMonthlyUnits: units,
    estimatedSellingPricePerUnitInr: pricePerUnit,
    unitLabel,
  };
}

function annotateBudgetSuitability(
  idea: ProsperityIdea,
  budgetInr: number
): ProsperityIdea {
  const equipmentCost = idea.suggestedPresetCostsInr.setupEquipmentCostInr;
  const workingCapital = Math.round(
    equipmentCost * (DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT / 100)
  );
  const estimatedMinimumSetupInr = equipmentCost + workingCapital;
  const withinBudget = estimatedMinimumSetupInr <= budgetInr;

  const budgetNote = withinBudget
    ? `Fits within your ₹${budgetInr.toLocaleString('en-IN')} budget (est. minimum setup ₹${estimatedMinimumSetupInr.toLocaleString('en-IN')} including ${DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT}% working capital buffer).`
    : `Requires additional funding: est. minimum setup ₹${estimatedMinimumSetupInr.toLocaleString('en-IN')} (equipment + ${DEFAULT_WORKING_CAPITAL_BUFFER_PERCENT}% working capital buffer) exceeds your ₹${budgetInr.toLocaleString('en-IN')} starting budget by ₹${(estimatedMinimumSetupInr - budgetInr).toLocaleString('en-IN')}.`;

  return {
    ...idea,
    estimatedMinimumSetupInr,
    budgetSuitability: withinBudget ? 'within_budget' : 'requires_additional_capital',
    budgetNote,
  };
}

const SAMPLE_PROSPERITY_IDEAS: ProsperityIdea[] = [
  {
    id: 'demo-idea-mushroom-starter',
    title: '[DEMO DATA] Low-Cost Backyard Paddy-Straw Mushroom Unit',
    category: 'Agricultural Waste Utilization',
    summary:
      'Grow oyster or paddy-straw mushrooms inside a small shaded thatched hut using clean chopped paddy straw and spawn.',
    requiredResources: ['Paddy Straw / Crop Residue', 'Shade Space'],
    basicPlanningSteps: [
      'Clean and soak chopped paddy straw; pasteurize in hot water or steam drum.',
      'Procure certified mushroom spawn from a KVK or State Horticulture depot.',
      'Maintain clean humidity and harvest flushes every 20–25 days for local vegetable markets.',
    ],
    suggestedPresetCostsInr: {
      setupEquipmentCostInr: 8500,
      monthlyRawMaterialCostInr: 2200,
      monthlyLaborAndUtilityCostInr: 1200,
      monthlyPackagingAndTransportInr: 600,
      estimatedMonthlyUnits: 120,
      estimatedSellingPricePerUnitInr: 65,
      unitLabel: 'kg',
    },
    supportAndComplianceNotes: [
      'KVKs offer free or low-fee 3–5 day practical mushroom cultivation training.',
    ],
    riskNotes: [
      'Requires clean sterilization to avoid green mould contamination.',
      'Estimated figures only; local fresh demand and shelf life limit batch sizes.',
    ],
    isDemoData: true,
  },
  {
    id: 'demo-idea-vermicompost',
    title: '[DEMO DATA] Crop Residue & Cow Dung Vermicompost Unit',
    category: 'Agricultural Waste Utilization',
    summary:
      'Convert paddy straw, crop stalks, and livestock dung into nutrient-rich vermicompost for local vegetable and orchard farmers.',
    requiredResources: ['Paddy Straw / Crop Residue', 'Cow Dung / Livestock Waste', 'Shade Space'],
    basicPlanningSteps: [
      'Construct low-cost shaded beds (HDPE vermibeds or brick pits) near water access.',
      'Source starter Eisenia fetida earthworms from your nearest Krishi Vigyan Kendra (KVK).',
      'Pre-decompose crop residue for 15–20 days before adding worms and maintain 50–60% moisture.',
    ],
    suggestedPresetCostsInr: {
      setupEquipmentCostInr: 22000,
      monthlyRawMaterialCostInr: 4000,
      monthlyLaborAndUtilityCostInr: 3500,
      monthlyPackagingAndTransportInr: 1500,
      estimatedMonthlyUnits: 1200,
      estimatedSellingPricePerUnitInr: 10,
      unitLabel: 'kg',
    },
    supportAndComplianceNotes: [
      'Consult local KVK for vermicomposting training and quality testing.',
      'Explore FPO / SHG group aggregation for bulk supply to nurseries.',
    ],
    riskNotes: [
      'Estimated figures only; local demand and moisture/heat management affect output.',
      'No profitability or income is guaranteed.',
    ],
    isDemoData: true,
  },
  {
    id: 'demo-idea-solar-dehydration',
    title: '[DEMO DATA] Solar-Dried Vegetable & Chilli Value Addition',
    category: 'Value-Added Agricultural Product',
    summary:
      'Use low-cost solar tunnel drying to preserve surplus tomatoes, leafy greens, or chillies when fresh mandi prices dip.',
    requiredResources: ['Fruits / Vegetables', 'Dry Chillies / Spices', 'Open Sunlight'],
    basicPlanningSteps: [
      'Build or procure a clean UV-sheet solar dryer tray setup off the ground.',
      'Wash, slice, and blanch produce hygienically before drying to target moisture.',
      'Pack dried flakes or powder in airtight food-grade pouches.',
    ],
    suggestedPresetCostsInr: {
      setupEquipmentCostInr: 28000,
      monthlyRawMaterialCostInr: 9000,
      monthlyLaborAndUtilityCostInr: 4000,
      monthlyPackagingAndTransportInr: 2000,
      estimatedMonthlyUnits: 160,
      estimatedSellingPricePerUnitInr: 120,
      unitLabel: '250g pack',
    },
    supportAndComplianceNotes: [
      'Verify food hygiene and FSSAI labeling requirements before retail branding.',
      'Partner with women SHGs or local FPOs for shared dryer capacity.',
    ],
    riskNotes: [
      'Monsoon cloud cover slows solar drying unless backup heat is available.',
      'Profitability is never guaranteed; validate buyers before scaling.',
    ],
    isDemoData: true,
  },
  {
    id: 'demo-idea-dairy-fodder',
    title: '[DEMO DATA] Chaff-Cutting & Silage Fodder Enterprise',
    category: 'Local Rural Enterprise',
    summary:
      'Process maize stover and green fodder into bagged silage or chaffed feed for dairy farmers during dry summer months.',
    requiredResources: ['Milk / Dairy', 'Paddy Straw / Crop Residue', 'Millets / Grains'],
    basicPlanningSteps: [
      'Survey dairy households within 5 km to assess dry-season fodder shortages.',
      'Procure a chaff cutter and airtight silage bags.',
      'Coordinate with village milk cooperative societies.',
    ],
    suggestedPresetCostsInr: {
      setupEquipmentCostInr: 32000,
      monthlyRawMaterialCostInr: 11000,
      monthlyLaborAndUtilityCostInr: 4500,
      monthlyPackagingAndTransportInr: 2000,
      estimatedMonthlyUnits: 250,
      estimatedSellingPricePerUnitInr: 80,
      unitLabel: '20kg bag',
    },
    supportAndComplianceNotes: [
      'Consult veterinary / KVK livestock specialists for proper silage fermentation hygiene.',
    ],
    riskNotes: [
      'Improper sealing can spoil silage; train operators before bulk bagging.',
      'Sample cost structure only — verify local fodder rates.',
    ],
    isDemoData: true,
  },
  {
    id: 'demo-idea-millet-cleaning',
    title: '[DEMO DATA] Small-Scale Millet Grading & Flour Packaging Unit',
    category: 'Small-Scale Food Processing',
    summary:
      'Clean, destone, and pack locally grown millets, pulses, or turmeric for direct sale to town retailers and FPO outlets.',
    requiredResources: ['Millets / Grains', 'Oilseeds / Pulses', 'Single-Phase Electricity'],
    basicPlanningSteps: [
      'Verify local demand in nearby mandis, weekly haats, and town kirana stores.',
      'Start with a compact food-grade pulverizer/grader and moisture-proof pouch sealing.',
      'Obtain basic FSSAI registration before packaged retail sales.',
    ],
    suggestedPresetCostsInr: {
      setupEquipmentCostInr: 45000,
      monthlyRawMaterialCostInr: 18000,
      monthlyLaborAndUtilityCostInr: 5000,
      monthlyPackagingAndTransportInr: 2500,
      estimatedMonthlyUnits: 350,
      estimatedSellingPricePerUnitInr: 85,
      unitLabel: 'kg pack',
    },
    supportAndComplianceNotes: [
      'Basic FSSAI registration is mandatory for packaged food products.',
      'Check PMFME (PM Formalisation of Micro Food Processing Enterprises) official portal for training/support.',
    ],
    riskNotes: [
      'Raw grain price fluctuations and storage pests require careful inventory control.',
      'All financial values are illustrative estimates only.',
    ],
    isDemoData: true,
  },
];

function resourceKeywordsMatch(userResources: string[], requiredResources: string[]): number {
  let matches = 0;
  const normalizedRequired = requiredResources.map((r) => r.toLowerCase());
  for (const res of userResources) {
    const tokens = res
      .toLowerCase()
      .split(/[\s/,]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3);
    if (
      normalizedRequired.some((req) =>
        tokens.some((tok) => req.includes(tok))
      )
    ) {
      matches += 1;
    }
  }
  return matches;
}

function toSavedRecommendationDTO(doc: IRecommendation): SavedProsperityRecommendationDTO {
  return {
    id: String(doc._id),
    farmerId: String(doc.farmerId),
    module: 'gram-udyam',
    recordType: doc.recordType ?? 'business_plan',
    language: doc.language,
    title: doc.title,
    summary: doc.summary,
    actionItems: doc.actionItems ?? [],
    ...(doc.locationUsed ? { locationUsed: doc.locationUsed } : {}),
    ...(typeof doc.budgetInr === 'number' ? { budgetInr: doc.budgetInr } : {}),
    ...(doc.estimate ? { estimate: doc.estimate } : {}),
    mode: doc.mode,
    source: doc.source,
    ...(doc.disclaimer ? { disclaimer: doc.disclaimer } : {}),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    ...(doc.mode === 'demo' ? { isDemoData: true } : {}),
  };
}

async function persistRecommendationRecord(params: {
  farmerId?: string;
  recordType: 'idea_set' | 'business_plan' | 'cost_estimate';
  language: ProsperitySaveRecommendationInput['language'];
  title: string;
  summary: string;
  actionItems: string[];
  locationUsed?: string;
  budgetInr?: number;
  estimate?: ProsperityEstimateResult;
  mode: DataMode;
  source: string;
  disclaimer?: string;
  requireExistingFarmer?: boolean;
}): Promise<{ persisted: boolean; saved?: SavedProsperityRecommendationDTO }> {
  if (!params.farmerId) {
    return { persisted: false };
  }

  if (isLiveDatabaseActive()) {
    if (!mongoose.isValidObjectId(params.farmerId)) {
      if (params.requireExistingFarmer) {
        throw new AppError('Invalid farmer ID format.', 400, 'INVALID_FARMER_ID');
      }
      return { persisted: false };
    }

    const farmerExists = await FarmerProfile.exists({ _id: params.farmerId });
    if (!farmerExists) {
      if (params.requireExistingFarmer) {
        throw new AppError(
          `Farmer profile not found for ID: ${params.farmerId}`,
          404,
          'FARMER_NOT_FOUND'
        );
      }
      return { persisted: false };
    }

    const created = await Recommendation.create({
      farmerId: params.farmerId,
      module: 'gram-udyam',
      recordType: params.recordType,
      language: params.language,
      title: params.title,
      summary: params.summary,
      actionItems: params.actionItems,
      ...(params.locationUsed ? { locationUsed: params.locationUsed } : {}),
      ...(typeof params.budgetInr === 'number' ? { budgetInr: params.budgetInr } : {}),
      ...(params.estimate ? { estimate: params.estimate } : {}),
      mode: params.mode,
      source: params.source,
      ...(params.disclaimer ? { disclaimer: params.disclaimer } : {}),
    });

    return {
      persisted: true,
      saved: toSavedRecommendationDTO(created),
    };
  }

  const demoFarmer = demoPersistenceAdapter.getFarmerById(params.farmerId);
  if (!demoFarmer) {
    if (params.requireExistingFarmer) {
      throw new AppError(
        `Demo farmer profile not found for ID: ${params.farmerId}`,
        404,
        'FARMER_NOT_FOUND'
      );
    }
    return { persisted: false };
  }

  const saved = demoPersistenceAdapter.addProsperityRecommendation(params.farmerId, {
    module: 'gram-udyam',
    recordType: params.recordType,
    language: params.language,
    title: params.title,
    summary: params.summary,
    actionItems: params.actionItems,
    ...(params.locationUsed ? { locationUsed: params.locationUsed } : {}),
    ...(typeof params.budgetInr === 'number' ? { budgetInr: params.budgetInr } : {}),
    ...(params.estimate ? { estimate: params.estimate } : {}),
    mode: params.mode,
    source: DEMO_PERSISTENCE_SOURCE,
    ...(params.disclaimer ? { disclaimer: params.disclaimer } : {}),
  });

  return {
    persisted: false,
    ...(saved ? { saved } : {}),
  };
}

export async function generateProsperityIdeas(input: ProsperityIdeasInput): Promise<{
  data: {
    ideas: ProsperityIdea[];
    location: string;
    locationUsed: string;
    locationSource: 'farmer_profile' | 'custom_input';
    budgetInr: number;
    savedRecordId?: string;
  };
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer: string;
}> {
  const locationUsed = input.location.trim();
  const locationSource = input.locationSource ?? 'custom_input';

  let ideas: ProsperityIdea[];
  let mode: DataMode;
  let source: string;
  let disclaimer: string;

  if (isGeminiLiveEnabled()) {
    const aiIdeas = await generateProsperityIdeasWithGemini({
      resources: input.resources,
      budgetInr: input.budgetInr,
      location: locationUsed,
      interests: input.interests,
      language: input.language,
    });

    ideas = aiIdeas.map((idea) =>
      annotateBudgetSuitability(
        {
          id: `idea-${crypto.randomUUID().slice(0, 8)}`,
          title: idea.title,
          category: idea.category,
          summary: idea.summary,
          requiredResources: idea.requiredResources,
          basicPlanningSteps: idea.basicPlanningSteps,
          suggestedPresetCostsInr: buildPresetCosts(input.budgetInr, idea.unitLabel),
          supportAndComplianceNotes: idea.supportAndComplianceNotes,
          riskNotes: idea.riskNotes,
          isDemoData: false,
        },
        input.budgetInr
      )
    );
    mode = 'live';
    source = 'Google Gemini (@google/genai) + Deterministic Cost Presets';
    disclaimer =
      'ADVISORY ESTIMATES ONLY: Business ideas are AI-assisted suggestions and preset figures are rough starting inputs. Validate local demand and costs; profitability and employment are never guaranteed.';
  } else {
    const lowerInterests = input.interests.map((i) => i.toLowerCase());

    ideas = SAMPLE_PROSPERITY_IDEAS.map((idea) => {
      const annotated = annotateBudgetSuitability(idea, input.budgetInr);
      let score = 0;
      if (annotated.budgetSuitability === 'within_budget') {
        score += 5;
      }
      if (lowerInterests.some((i) => idea.category.toLowerCase() === i)) {
        score += 4;
      } else if (
        lowerInterests.some((i) => idea.category.toLowerCase().includes(i.split(' ')[0]))
      ) {
        score += 2;
      }
      score += resourceKeywordsMatch(input.resources, idea.requiredResources) * 3;
      return { idea: annotated, score };
    })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (
          (a.idea.estimatedMinimumSetupInr ?? 0) -
          (b.idea.estimatedMinimumSetupInr ?? 0)
        );
      })
      .slice(0, 3)
      .map((entry) => entry.idea);

    mode = 'demo';
    source = 'Sample Demo Rural Enterprise Catalogue (Gemini Not Configured)';
    disclaimer =
      'DEMO DATA & ESTIMATES ONLY: Live Gemini AI is not configured. Showing budget-evaluated sample rural enterprise tracks; profitability and employment are never guaranteed.';
  }

  let persisted = false;
  let savedRecordId: string | undefined;

  if (input.farmerId && ideas.length > 0) {
    const topIdea = ideas[0];
    const saveResult = await persistRecommendationRecord({
      farmerId: input.farmerId,
      recordType: 'idea_set',
      language: input.language,
      title: `Ideas for ${locationUsed} (Budget ₹${input.budgetInr.toLocaleString('en-IN')})`,
      summary: `Top match: ${topIdea.title}. ${topIdea.budgetNote ?? topIdea.summary}`,
      actionItems: ideas.map((item) => `${item.title} — ${item.budgetNote ?? item.summary}`),
      locationUsed,
      budgetInr: input.budgetInr,
      mode,
      source,
      disclaimer,
      requireExistingFarmer: false,
    });
    persisted = saveResult.persisted;
    savedRecordId = saveResult.saved?.id;
  }

  return {
    data: {
      ideas,
      location: locationUsed,
      locationUsed,
      locationSource,
      budgetInr: input.budgetInr,
      ...(savedRecordId ? { savedRecordId } : {}),
    },
    mode,
    source,
    persisted,
    disclaimer,
  };
}

export async function calculateAndSaveEstimate(input: ProsperityEstimateInput): Promise<{
  data: ProsperityEstimateResult;
  mode: DataMode;
  source: string;
  persisted: boolean;
  savedRecommendation?: SavedProsperityRecommendationDTO;
}> {
  const estimate = calculateProsperityEstimate(input);
  let persisted = false;
  let savedRecommendation: SavedProsperityRecommendationDTO | undefined;

  if (input.saveToHistory && input.farmerId) {
    const mode: DataMode = isLiveDatabaseActive() ? 'live' : 'demo';
    const source = 'GramUdyam Deterministic Financial Calculator';
    const saveResult = await persistRecommendationRecord({
      farmerId: input.farmerId,
      recordType: 'cost_estimate',
      language: input.language,
      title: `ESTIMATE ONLY: ${estimate.ideaTitle}`,
      summary: `Setup ₹${estimate.outputs.estimatedSetupCostInr.toLocaleString('en-IN')} · Est. monthly net margin ₹${estimate.outputs.estimatedMonthlyNetMarginInr.toLocaleString('en-IN')} (${estimate.outputs.estimatedBreakEvenMonths !== null ? `~${estimate.outputs.estimatedBreakEvenMonths} mo payback` : 'no payback at current margin'}).`,
      actionItems: [...estimate.calculationNotes, ...(estimate.assumptions ?? [])],
      ...(input.locationUsed ? { locationUsed: input.locationUsed } : {}),
      estimate,
      mode,
      source,
      disclaimer: estimate.disclaimer,
      requireExistingFarmer: true,
    });
    persisted = saveResult.persisted;
    savedRecommendation = saveResult.saved;
  }

  return {
    data: estimate,
    mode: 'live',
    source: 'GramUdyam Deterministic Financial Calculator',
    persisted,
    ...(savedRecommendation ? { savedRecommendation } : {}),
  };
}

export async function saveProsperityRecommendation(
  input: ProsperitySaveRecommendationInput
): Promise<{
  data: SavedProsperityRecommendationDTO;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  const liveDb = isLiveDatabaseActive();
  const mode: DataMode = liveDb ? 'live' : 'demo';
  const source = liveDb
    ? 'MongoDB Atlas (Mongoose)'
    : DEMO_PERSISTENCE_SOURCE;
  const disclaimer =
    'ESTIMATE ONLY — Saved farm income ideas, plans, and cost calculations are planning estimates only and never guarantee profitability.';

  const saveResult = await persistRecommendationRecord({
    farmerId: input.farmerId,
    recordType: input.recordType,
    language: input.language,
    title: input.title,
    summary: input.summary,
    actionItems: input.actionItems,
    ...(input.locationUsed ? { locationUsed: input.locationUsed } : {}),
    ...(typeof input.budgetInr === 'number' ? { budgetInr: input.budgetInr } : {}),
    ...(input.estimate ? { estimate: input.estimate as ProsperityEstimateResult } : {}),
    mode,
    source,
    disclaimer,
    requireExistingFarmer: true,
  });

  if (!saveResult.saved) {
    throw new AppError(
      'Unable to save recommendation record for this farmer.',
      500,
      'RECOMMENDATION_SAVE_FAILED'
    );
  }

  return {
    data: saveResult.saved,
    mode,
    source,
    persisted: saveResult.persisted,
    disclaimer: liveDb ? disclaimer : DEMO_PERSISTENCE_DISCLAIMER,
  };
}

export async function getFarmerProsperityRecommendations(
  farmerId: string,
  query: ProsperityRecommendationsQuery
): Promise<{
  data: {
    farmerId: string;
    recommendations: SavedProsperityRecommendationDTO[];
    total: number;
  };
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  if (!isLiveDatabaseActive()) {
    const farmer = demoPersistenceAdapter.getFarmerById(farmerId);
    if (!farmer) {
      throw new AppError(
        `Demo farmer profile not found for ID: ${farmerId}`,
        404,
        'FARMER_NOT_FOUND'
      );
    }

    const recommendations = demoPersistenceAdapter.getProsperityRecommendationsByFarmerId(
      farmerId,
      query.limit
    );

    return {
      data: {
        farmerId,
        recommendations,
        total: recommendations.length,
      },
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  if (!mongoose.isValidObjectId(farmerId)) {
    throw new AppError('Invalid farmer ID format.', 400, 'INVALID_FARMER_ID');
  }

  const farmerExists = await FarmerProfile.exists({ _id: farmerId });
  if (!farmerExists) {
    throw new AppError(`Farmer profile not found for ID: ${farmerId}`, 404, 'FARMER_NOT_FOUND');
  }

  const docs = await Recommendation.find({
    farmerId,
    module: 'gram-udyam',
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(query.limit);

  const recommendations = docs.map(toSavedRecommendationDTO);

  return {
    data: {
      farmerId,
      recommendations,
      total: recommendations.length,
    },
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}
