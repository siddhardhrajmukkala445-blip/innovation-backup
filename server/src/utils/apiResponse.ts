import type { Response } from 'express';
import type { ApiResponse, DataMode, ResponseMeta } from '../types';

interface SendSuccessOptions<T> {
  res: Response;
  statusCode?: number;
  data: T;
  mode: DataMode;
  source: string;
  persisted?: boolean;
  message?: string;
  disclaimer?: string;
}

export function buildMeta(
  mode: DataMode,
  source: string,
  persisted?: boolean,
  disclaimer?: string
): ResponseMeta {
  return {
    mode,
    source,
    fetchedAt: new Date().toISOString(),
    ...(persisted !== undefined ? { persisted } : {}),
    ...(disclaimer ? { disclaimer } : {}),
  };
}

export function sendSuccess<T>({
  res,
  statusCode = 200,
  data,
  mode,
  source,
  persisted,
  message,
  disclaimer,
}: SendSuccessOptions<T>): Response {
  const payload: ApiResponse<T> = {
    success: true,
    ...(message ? { message } : {}),
    meta: buildMeta(mode, source, persisted, disclaimer),
    data,
  };

  return res.status(statusCode).json(payload);
}
