import type { Request, Response } from 'express';
import { getMarketPriceHistory, getMarketPrices } from '../services/marketService';
import { sendSuccess } from '../utils/apiResponse';
import type { MarketHistoryQuery, MarketPricesQuery } from '../validators/moduleValidators';

export async function getMarketPricesHandler(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as MarketPricesQuery;
  const result = await getMarketPrices(query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function getMarketHistoryHandler(req: Request, res: Response): Promise<Response> {
  const query = req.query as unknown as MarketHistoryQuery;
  const result = await getMarketPriceHistory(query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}
