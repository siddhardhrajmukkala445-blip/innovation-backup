import type { Request, Response } from 'express';
import { analyzeCropHealth, getFarmerCropReports } from '../services/cropService';
import { sendSuccess } from '../utils/apiResponse';
import type { CropAnalyzeBody, CropReportsQuery } from '../validators/moduleValidators';

export async function postCropAnalyze(req: Request, res: Response): Promise<Response> {
  const body = req.body as CropAnalyzeBody;
  const result = await analyzeCropHealth({
    body,
    file: req.file,
  });

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function getCropReports(req: Request, res: Response): Promise<Response> {
  const farmerId = String(req.params.farmerId);
  const query = req.query as unknown as CropReportsQuery;
  const result = await getFarmerCropReports(farmerId, query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
