import type { Request, Response } from 'express';
import { getHealthStatus } from '../services/healthService';
import { sendSuccess } from '../utils/apiResponse';

export function getHealth(_req: Request, res: Response): Response {
  const health = getHealthStatus();

  return sendSuccess({
    res,
    data: health,
    mode: health.demoMode.enabled ? 'demo' : 'live',
    source: 'RythuVani API Runtime',
    message: health.demoMode.enabled
      ? 'Server is healthy and running in Demo Mode.'
      : 'Server is healthy and running in Live Mode.',
  });
}
