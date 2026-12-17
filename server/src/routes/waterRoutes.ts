import { Router } from 'express';
import { postWaterAdvice } from '../controllers/waterController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import { waterAdviceSchema } from '../validators/weatherWaterValidators';

const waterRoutes = Router();

waterRoutes.post(
  '/water/advice',
  validateRequest({ body: waterAdviceSchema }),
  asyncHandler(postWaterAdvice)
);

export default waterRoutes;
