import type { MarketComparisonSummary, MarketPriceRecord, MarketPriceTrend } from '../types';
import { cleanCommodityToken, normalizeCommodityName } from './commodityNormalizer';

const INVALID_PRICE_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'nil',
  'null',
  'none',
  '-',
  '--',
  'nan',
  'undefined',
]);

export function parseMarketPriceNumber(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw * 100) / 100;
  }

  if (typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (INVALID_PRICE_TOKENS.has(trimmed.toLowerCase())) {
    return null;
  }

  const numericStr = trimmed.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(numericStr)) {
    return null;
  }

  const parsed = Number(numericStr);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}

export function validateMinMaxModalPrices(raw: {
  minPrice?: unknown;
  maxPrice?: unknown;
  modalPrice?: unknown;
}): {
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number | null;
  hasAnyValidPrice: boolean;
} {
  let minPrice = parseMarketPriceNumber(raw.minPrice);
  let maxPrice = parseMarketPriceNumber(raw.maxPrice);
  const modalPrice = parseMarketPriceNumber(raw.modalPrice);

  // Reject inverted min > max range rather than fabricating numbers
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    minPrice = null;
    maxPrice = null;
  }

  return {
    minPrice,
    maxPrice,
    modalPrice,
    hasAnyValidPrice: minPrice !== null || maxPrice !== null || modalPrice !== null,
  };
}

export function parseMarketArrivalDate(
  raw: unknown
): { isoDate: string; dateObj: Date } | null {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    const isoDate = raw.toISOString().slice(0, 10);
    return { isoDate, dateObj: new Date(`${isoDate}T00:00:00.000Z`) };
  }

  if (typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed || INVALID_PRICE_TOKENS.has(trimmed.toLowerCase())) {
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY (AGMARKNET standard format)
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const utcMs = Date.UTC(year, month - 1, day);
    const dt = new Date(utcMs);
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return { isoDate: dt.toISOString().slice(0, 10), dateObj: dt };
    }
    return null;
  }

  // YYYY-MM-DD or full ISO string
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const utcMs = Date.UTC(year, month - 1, day);
    const dt = new Date(utcMs);
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return { isoDate: dt.toISOString().slice(0, 10), dateObj: dt };
    }
    return null;
  }

  return null;
}

export function normalizeLocationToken(raw?: string | null): string {
  return cleanCommodityToken(raw ?? '');
}

export function buildMarketRecordDedupeKey(record: {
  commodity: string;
  variety?: string;
  state: string;
  district: string;
  market: string;
  arrivalDate: string;
}): string {
  const canonicalCommodity = normalizeCommodityName(record.commodity).canonical;
  return [
    canonicalCommodity,
    normalizeLocationToken(record.state),
    normalizeLocationToken(record.district),
    normalizeLocationToken(record.market),
    normalizeLocationToken(record.variety || 'standard'),
    record.arrivalDate.trim(),
  ].join('|');
}

export function buildMarketComparison(records: MarketPriceRecord[]): MarketComparisonSummary {
  if (records.length === 0) {
    return { marketCount: 0 };
  }

  let lowestMinRecord: MarketPriceRecord | null = null;
  let highestModalRecord: MarketPriceRecord | null = null;
  let modalSum = 0;
  let modalCount = 0;

  for (const r of records) {
    if (r.minPrice !== null && r.minPrice > 0) {
      if (!lowestMinRecord || (lowestMinRecord.minPrice !== null && r.minPrice < lowestMinRecord.minPrice)) {
        lowestMinRecord = r;
      }
    }
    if (r.modalPrice !== null && r.modalPrice > 0) {
      if (
        !highestModalRecord ||
        (highestModalRecord.modalPrice !== null && r.modalPrice > highestModalRecord.modalPrice)
      ) {
        highestModalRecord = r;
      }
      modalSum += r.modalPrice;
      modalCount += 1;
    }
  }

  return {
    marketCount: records.length,
    ...(lowestMinRecord && lowestMinRecord.minPrice !== null
      ? {
          lowestMinPrice: {
            market: lowestMinRecord.market,
            district: lowestMinRecord.district,
            price: lowestMinRecord.minPrice,
          },
        }
      : {}),
    ...(highestModalRecord && highestModalRecord.modalPrice !== null
      ? {
          highestModalPrice: {
            market: highestModalRecord.market,
            district: highestModalRecord.district,
            price: highestModalRecord.modalPrice,
          },
        }
      : {}),
    ...(modalCount > 0 ? { averageModalPrice: Math.round(modalSum / modalCount) } : {}),
  };
}

export function computePriceTrend(records: MarketPriceRecord[]): MarketPriceTrend {
  // Group valid modal prices by distinct arrivalDate (YYYY-MM-DD) sorted chronologically
  const byDate = new Map<string, number[]>();

  for (const rec of records) {
    if (rec.isDemoData) continue;
    const parsedDate = parseMarketArrivalDate(rec.arrivalDate);
    if (!parsedDate || rec.modalPrice === null || rec.modalPrice <= 0) continue;
    const list = byDate.get(parsedDate.isoDate) ?? [];
    list.push(rec.modalPrice);
    byDate.set(parsedDate.isoDate, list);
  }

  const orderedDates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
  if (orderedDates.length < 2) {
    return {
      available: false,
      direction: 'insufficient_data',
      pointCount: orderedDates.length,
      reason:
        orderedDates.length === 0
          ? 'No dated live historical price records are available for the selected filters.'
          : 'At least 2 distinct dated observations are required before showing a price trend.',
    };
  }

  const dailySeries = orderedDates.map((date) => {
    const values = byDate.get(date) ?? [];
    const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
    return { date, avgModalPrice: Math.round(avg) };
  });

  const first = dailySeries[0];
  const last = dailySeries[dailySeries.length - 1];
  const diff = last.avgModalPrice - first.avgModalPrice;
  const changePercent =
    first.avgModalPrice > 0
      ? Math.round((diff / first.avgModalPrice) * 1000) / 10
      : 0;

  let direction: MarketPriceTrend['direction'] = 'stable';
  if (changePercent >= 2) direction = 'up';
  else if (changePercent <= -2) direction = 'down';

  return {
    available: true,
    direction,
    pointCount: dailySeries.length,
    firstDate: first.date,
    lastDate: last.date,
    firstModalPrice: first.avgModalPrice,
    lastModalPrice: last.avgModalPrice,
    changePercent,
    dailySeries,
  };
}
