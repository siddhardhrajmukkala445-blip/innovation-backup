import { Router } from 'express';
import {
  createFarmer,
  getFarmer,
  updateFarmer,
} from '../controllers/farmerController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createFarmerSchema,
  farmerIdParamSchema,
  updateFarmerSchema,
} from '../validators/farmerValidators';

const farmerRoutes = Router();

farmerRoutes.post(
  '/farmers',
  validateRequest({ body: createFarmerSchema }),
  asyncHandler(createFarmer)
);

farmerRoutes.get(
  '/farmers/:id',
  validateRequest({ params: farmerIdParamSchema }),
  asyncHandler(getFarmer)
);

farmerRoutes.put(
  '/farmers/:id',
  validateRequest({ params: farmerIdParamSchema, body: updateFarmerSchema }),
  asyncHandler(updateFarmer)
);

export default farmerRoutes;
