import type { Request, Response } from 'express';
import { getSchemeById, listSchemes } from '../services/schemeService';
import { sendSuccess } from '../utils/apiResponse';
import type { SchemesListQuery } from '../validators/moduleValidators';

export async function getSchemesHandler(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as SchemesListQuery;
  const result = await listSchemes(query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function getSchemeByIdHandler(req: Request, res: Response): Promise<Response> {
  const id = String(req.params.id);
  const result = await getSchemeById(id);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
