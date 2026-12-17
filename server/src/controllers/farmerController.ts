import type { Request, Response } from 'express';
import {
  createFarmerProfile,
  getFarmerProfileById,
  updateFarmerProfile,
} from '../services/farmerService';
import { sendSuccess } from '../utils/apiResponse';
import type { CreateFarmerInput, UpdateFarmerInput } from '../validators/farmerValidators';

export async function createFarmer(req: Request, res: Response): Promise<Response> {
  const input = req.body as CreateFarmerInput;
  const result = await createFarmerProfile(input);

  return sendSuccess({
    res,
    statusCode: 201,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    message: result.persisted
      ? 'Farmer profile created and saved to database.'
      : 'Farmer profile created in temporary Demo Mode memory (not permanently persisted).',
    disclaimer: result.disclaimer,
  });
}

export async function getFarmer(req: Request, res: Response): Promise<Response> {
  const id = String(req.params.id);
  const result = await getFarmerProfileById(id);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function updateFarmer(req: Request, res: Response): Promise<Response> {
  const id = String(req.params.id);
  const input = req.body as UpdateFarmerInput;
  const result = await updateFarmerProfile(id, input);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    message: result.persisted
      ? 'Farmer profile updated in database.'
      : 'Farmer profile updated in temporary Demo Mode memory (not permanently persisted).',
    disclaimer: result.disclaimer,
  });
}
