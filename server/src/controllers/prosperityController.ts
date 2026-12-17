import type { Request, Response } from 'express';
import {
  calculateAndSaveEstimate,
  generateProsperityIdeas,
  getFarmerProsperityRecommendations,
  saveProsperityRecommendation,
} from '../services/prosperityService';
import { sendSuccess } from '../utils/apiResponse';
import type {
  ProsperityEstimateInput,
  ProsperityIdeasInput,
  ProsperityRecommendationsQuery,
  ProsperitySaveRecommendationInput,
} from '../validators/moduleValidators';

export async function postProsperityIdeas(req: Request, res: Response): Promise<Response> {
  const input = req.body as ProsperityIdeasInput;
  const result = await generateProsperityIdeas(input);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function postProsperityEstimate(req: Request, res: Response): Promise<Response> {
  const input = req.body as ProsperityEstimateInput;
  const result = await calculateAndSaveEstimate(input);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.data.disclaimer,
  });
}

export async function postProsperityRecommendation(
  req: Request,
  res: Response
): Promise<Response> {
  const input = req.body as ProsperitySaveRecommendationInput;
  const result = await saveProsperityRecommendation(input);

  return sendSuccess({
    res,
    statusCode: 201,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function getProsperityRecommendations(
  req: Request,
  res: Response
): Promise<Response> {
  const farmerId = String(req.params.farmerId);
  const query = req.query as unknown as ProsperityRecommendationsQuery;
  const result = await getFarmerProsperityRecommendations(farmerId, query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
