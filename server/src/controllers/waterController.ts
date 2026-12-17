import type { Request, Response } from 'express';
import { generateWaterAdvice } from '../services/waterService';
import { sendSuccess } from '../utils/apiResponse';
import type { WaterAdviceInput } from '../validators/weatherWaterValidators';

export async function postWaterAdvice(req: Request, res: Response): Promise<Response> {
  const input = req.body as WaterAdviceInput;
  const result = await generateWaterAdvice(input);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
