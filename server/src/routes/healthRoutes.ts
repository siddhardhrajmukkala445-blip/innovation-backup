import { Router } from 'express';
import { getHealth } from '../controllers/healthController';
import { asyncHandler } from '../utils/asyncHandler';

const healthRoutes = Router();

healthRoutes.get('/health', asyncHandler(getHealth));

export default healthRoutes;
