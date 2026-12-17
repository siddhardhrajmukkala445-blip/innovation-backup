import { Router } from 'express';
import {
  getProsperityRecommendations,
  postProsperityEstimate,
  postProsperityIdeas,
  postProsperityRecommendation,
} from '../controllers/prosperityController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  prosperityEstimateSchema,
  prosperityFarmerIdParamSchema,
  prosperityIdeasSchema,
  prosperityRecommendationsQuerySchema,
  prosperitySaveRecommendationSchema,
} from '../validators/moduleValidators';

const prosperityRoutes = Router();

prosperityRoutes.post(
  '/prosperity/ideas',
  validateRequest({ body: prosperityIdeasSchema }),
  asyncHandler(postProsperityIdeas)
);

prosperityRoutes.post(
  '/prosperity/estimate',
  validateRequest({ body: prosperityEstimateSchema }),
  asyncHandler(postProsperityEstimate)
);

prosperityRoutes.post(
  '/prosperity/recommendations',
  validateRequest({ body: prosperitySaveRecommendationSchema }),
  asyncHandler(postProsperityRecommendation)
);

prosperityRoutes.get(
  '/prosperity/recommendations/:farmerId',
  validateRequest({
    params: prosperityFarmerIdParamSchema,
    query: prosperityRecommendationsQuerySchema,
  }),
  asyncHandler(getProsperityRecommendations)
);

export default prosperityRoutes;
