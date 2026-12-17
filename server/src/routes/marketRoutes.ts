import { Router } from 'express';
import { getMarketHistoryHandler, getMarketPricesHandler } from '../controllers/marketController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import { marketHistoryQuerySchema, marketPricesQuerySchema } from '../validators/moduleValidators';

const marketRoutes = Router();

marketRoutes.get(
  '/market/prices',
  validateRequest({ query: marketPricesQuerySchema }),
  asyncHandler(getMarketPricesHandler)
);

marketRoutes.get(
  '/market/history',
  validateRequest({ query: marketHistoryQuerySchema }),
  asyncHandler(getMarketHistoryHandler)
);

export default marketRoutes;
