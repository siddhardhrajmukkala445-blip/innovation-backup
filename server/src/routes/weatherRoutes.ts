import { Router } from 'express';
import { getWeather } from '../controllers/weatherController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import { weatherQuerySchema } from '../validators/weatherWaterValidators';

const weatherRoutes = Router();

weatherRoutes.get(
  '/weather',
  validateRequest({ query: weatherQuerySchema }),
  asyncHandler(getWeather)
);

export default weatherRoutes;
