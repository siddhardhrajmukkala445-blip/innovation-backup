import { Router } from 'express';
import { getCropReports, postCropAnalyze } from '../controllers/cropController';
import { tempImageUpload } from '../middleware/upload';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  cropAnalyzeBodySchema,
  cropReportsFarmerIdParamSchema,
  cropReportsQuerySchema,
} from '../validators/moduleValidators';

const cropRoutes = Router();

cropRoutes.post(
  '/crop/analyze',
  tempImageUpload.single('image'),
  validateRequest({ body: cropAnalyzeBodySchema }),
  asyncHandler(postCropAnalyze)
);

cropRoutes.get(
  '/crop/reports/:farmerId',
  validateRequest({
    params: cropReportsFarmerIdParamSchema,
    query: cropReportsQuerySchema,
  }),
  asyncHandler(getCropReports)
);

export default cropRoutes;
