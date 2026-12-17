import { Router } from 'express';
import {
  getSchemeByIdHandler,
  getSchemesHandler,
} from '../controllers/schemeController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  schemeIdParamSchema,
  schemesListQuerySchema,
} from '../validators/moduleValidators';

const schemeRoutes = Router();

schemeRoutes.get(
  '/schemes',
  validateRequest({ query: schemesListQuerySchema }),
  asyncHandler(getSchemesHandler)
);

schemeRoutes.get(
  '/schemes/:id',
  validateRequest({ params: schemeIdParamSchema }),
  asyncHandler(getSchemeByIdHandler)
);

export default schemeRoutes;
