import { getDatabaseStatus } from '../config/database';
import { env, resolvedDataGovApiKey } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { MarketPrice, type IMarketPrice } from '../models';
import type {
  DataMode,
  MarketHistoryResponseData,
  MarketPriceRecord,
  MarketPricesResponseData,
} from '../types';
import { commoditiesMatch, normalizeCommodityName } from '../utils/commodityNormalizer';
import {
  buildMarketComparison,
  buildMarketRecordDedupeKey,
  computePriceTrend,
  normalizeLocationToken,
  parseMarketArrivalDate,
  validateMinMaxModalPrices,
} from '../utils/marketValidation';
import type { MarketHistoryQuery, MarketPricesQuery } from '../validators/moduleValidators';

const SAMPLE_DEMO_MANDI_RECORDS: MarketPriceRecord[] = [
  {
    commodity: 'Paddy(Dhan)(Common)',
    canonicalCommodity: 'paddy',
    variety: 'Common',
    grade: 'FAQ',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    market: '[DEMO DATA] Tenali Mandi',
    minPrice: 2150,
    maxPrice: 2340,
    modalPrice: 2260,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Paddy(Dhan)(Common)',
    canonicalCommodity: 'paddy',
    variety: 'Sona Masuri',
    grade: 'FAQ',
    state: 'Telangana',
    district: 'Nalgonda',
    market: '[DEMO DATA] Miryalaguda Mandi',
    minPrice: 2220,
    maxPrice: 2480,
    modalPrice: 2350,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Maize',
    canonicalCommodity: 'maize',
    variety: 'Hybrid Yellow',
    grade: 'FAQ',
    state: 'Telangana',
    district: 'Karimnagar',
    market: '[DEMO DATA] Karimnagar Mandi',
    minPrice: 1980,
    maxPrice: 2240,
    modalPrice: 2120,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Turmeric',
    canonicalCommodity: 'turmeric',
    variety: 'Finger',
    grade: 'FAQ',
    state: 'Telangana',
    district: 'Nizamabad',
    market: '[DEMO DATA] Nizamabad Turmeric Yard',
    minPrice: 11200,
    maxPrice: 13800,
    modalPrice: 12650,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Cotton',
    canonicalCommodity: 'cotton',
    variety: 'H-4',
    grade: 'FAQ',
    state: 'Telangana',
    district: 'Adilabad',
    market: '[DEMO DATA] Adilabad Market',
    minPrice: 6600,
    maxPrice: 7150,
    modalPrice: 6920,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Groundnut',
    canonicalCommodity: 'groundnut',
    variety: 'Bold',
    grade: 'FAQ',
    state: 'Karnataka',
    district: 'Dharwad',
    market: '[DEMO DATA] Hubballi Mandi',
    minPrice: 5500,
    maxPrice: 6250,
    modalPrice: 5900,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Wheat',
    canonicalCommodity: 'wheat',
    variety: 'Lokwan',
    grade: 'FAQ',
    state: 'Madhya Pradesh',
    district: 'Indore',
    market: '[DEMO DATA] Indore Mandi',
    minPrice: 2325,
    maxPrice: 2680,
    modalPrice: 2510,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
  {
    commodity: 'Dry Chillies',
    canonicalCommodity: 'chilli',
    variety: 'Teja',
    grade: 'FAQ',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    market: '[DEMO DATA] Guntur Chillies Yard',
    minPrice: 12500,
    maxPrice: 15800,
    modalPrice: 14200,
    unit: 'INR/Quintal',
    arrivalDate: 'Sample Date',
    isDemoData: true,
  },
];

interface DataGovRecordRaw {
  state?: string;
  district?: string;
  market?: string;
  commodity?: string;
  variety?: string;
  grade?: string;
  arrival_date?: string;
  min_price?: string | number | null;
  max_price?: string | number | null;
  modal_price?: string | number | null;
}

interface DataGovResponseRaw {
  status?: string;
  message?: string;
  updated_date?: string;
  records?: DataGovRecordRaw[];
}

function isLiveDatabaseActive(): boolean {
  return getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesLocation(filterValue: string | undefined, candidateValue: string): boolean {
  if (!filterValue?.trim()) return true;
  const target = normalizeLocationToken(filterValue);
  const candidate = normalizeLocationToken(candidateValue);
  if (!target) return true;
  return candidate === target || candidate.includes(target);
}

function filterRecords(
  records: MarketPriceRecord[],
  query: Pick<MarketPricesQuery, 'commodity' | 'state' | 'district' | 'limit'>
): MarketPriceRecord[] {
  return records
    .filter((r) => {
      const matchCommodity = !query.commodity || commoditiesMatch(query.commodity, r.commodity);
      const matchState = matchesLocation(query.state, r.state);
      const matchDistrict = matchesLocation(query.district, r.district);
      return matchCommodity && matchState && matchDistrict;
    })
    .slice(0, query.limit);
}

function deduplicateRecords(records: MarketPriceRecord[]): MarketPriceRecord[] {
  const seen = new Map<string, MarketPriceRecord>();
  for (const rec of records) {
    const key = buildMarketRecordDedupeKey(rec);
    if (!seen.has(key)) {
      seen.set(key, rec);
    }
  }
  return Array.from(seen.values());
}

export async function getMarketPrices(query: MarketPricesQuery): Promise<{
  data: MarketPricesResponseData;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  const dataGovApiKey =
    env.DATA_GOV_IN_API_KEY.trim() || env.DATA_GOV_API_KEY.trim() || resolvedDataGovApiKey;
  const hasApiKey = Boolean(dataGovApiKey);
  const useDemo = env.DEMO_MODE === 'true' || query.demo === 'true' || !hasApiKey;

  if (useDemo) {
    const records = filterRecords(SAMPLE_DEMO_MANDI_RECORDS, query);
    const providerStatus =
      env.DEMO_MODE === 'true' ? 'demo_mode' : 'credentials_unavailable';

    return {
      data: {
        providerStatus,
        providerName: 'Sample Demo Mandi Dataset (data.gov.in / AGMARKNET not connected)',
        resourceId: env.DATA_GOV_IN_RESOURCE_ID,
        lastUpdatedAt: new Date().toISOString(),
        filtersApplied: {
          ...(query.commodity ? { commodity: query.commodity } : {}),
          ...(query.state ? { state: query.state } : {}),
          ...(query.district ? { district: query.district } : {}),
        },
        comparison: buildMarketComparison(records),
        records,
        isDemoData: true,
      },
      mode: 'demo',
      source: 'Sample Demo Mandi Dataset (Not Live AGMARKNET)',
      persisted: false,
      disclaimer:
        'SAMPLE DEMO DATA: Live data.gov.in / AGMARKNET credentials are unavailable. Displayed prices are static samples for layout demonstration only and MUST NOT be treated as live mandi rates.',
    };
  }

  const params = new URLSearchParams({
    'api-key': dataGovApiKey,
    format: 'json',
    limit: String(query.limit),
  });
  if (query.commodity) {
    const norm = normalizeCommodityName(query.commodity);
    params.set('filters[commodity]', norm.agmarknetQuery);
  }
  if (query.state) params.set('filters[state]', query.state);
  if (query.district) params.set('filters[district]', query.district);

  const url = `https://api.data.gov.in/resource/${encodeURIComponent(
    env.DATA_GOV_IN_RESOURCE_ID
  )}?${params.toString()}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  let raw: DataGovResponseRaw;
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new AppError(
        `data.gov.in API returned HTTP ${response.status}. Check DATA_GOV_IN_API_KEY and dataset access.`,
        502,
        'MARKET_UPSTREAM_ERROR'
      );
    }
    raw = (await response.json()) as DataGovResponseRaw;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError('data.gov.in request timed out.', 504, 'MARKET_TIMEOUT');
    }
    const msg = error instanceof Error ? error.message : 'Network error';
    throw new AppError(`Failed to fetch data.gov.in mandi prices: ${msg}`, 502, 'MARKET_NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }

  const now = new Date();
  const parsedWithDates: Array<{ record: MarketPriceRecord; parsedDate: Date | null }> = [];

  for (const item of raw.records ?? []) {
    const commodityName = item.commodity?.trim();
    const marketName = item.market?.trim();
    const stateName = item.state?.trim() || '';
    const districtName = item.district?.trim() || '';

    if (!commodityName || !marketName) {
      continue;
    }

    const prices = validateMinMaxModalPrices({
      minPrice: item.min_price,
      maxPrice: item.max_price,
      modalPrice: item.modal_price,
    });
    if (!prices.hasAnyValidPrice) {
      continue;
    }

    const parsedDate = parseMarketArrivalDate(item.arrival_date);
    const normCommodity = normalizeCommodityName(commodityName);

    const record: MarketPriceRecord = {
      commodity: commodityName,
      canonicalCommodity: normCommodity.canonical,
      variety: item.variety?.trim() || 'Standard',
      grade: item.grade?.trim() || 'FAQ',
      state: stateName,
      district: districtName,
      market: marketName,
      minPrice: prices.minPrice,
      maxPrice: prices.maxPrice,
      modalPrice: prices.modalPrice,
      unit: 'INR/Quintal',
      arrivalDate: parsedDate ? parsedDate.isoDate : 'Date unavailable',
      source: 'data.gov.in / AGMARKNET',
      fetchedAt: now.toISOString(),
      isDemoData: false,
    };

    parsedWithDates.push({ record, parsedDate: parsedDate?.dateObj ?? null });
  }

  // Enforce requested commodity/location filters locally so upstream mismatches never leak unrelated rows
  const filteredEntries = parsedWithDates.filter(({ record }) => {
    const matchCommodity = !query.commodity || commoditiesMatch(query.commodity, record.commodity);
    const matchState = matchesLocation(query.state, record.state);
    const matchDistrict = matchesLocation(query.district, record.district);
    return matchCommodity && matchState && matchDistrict;
  });

  const dedupedRecords = deduplicateRecords(filteredEntries.map((e) => e.record)).slice(
    0,
    query.limit
  );

  const dbConnected = isLiveDatabaseActive();
  let persisted = false;

  if (dbConnected && filteredEntries.length > 0) {
    const dateByDedupeKey = new Map<string, Date>();
    for (const entry of filteredEntries) {
      if (entry.parsedDate) {
        dateByDedupeKey.set(buildMarketRecordDedupeKey(entry.record), entry.parsedDate);
      }
    }

    const ops = dedupedRecords
      .slice(0, 25)
      .map((r) => {
        const dedupeKey = buildMarketRecordDedupeKey(r);
        const arrivalDateObj = dateByDedupeKey.get(dedupeKey);
        if (!arrivalDateObj) return null;
        return {
          updateOne: {
            filter: { dedupeKey },
            update: {
              $set: {
                commodity: r.commodity,
                canonicalCommodity:
                  r.canonicalCommodity ?? normalizeCommodityName(r.commodity).canonical,
                variety: r.variety,
                grade: r.grade,
                state: r.state,
                district: r.district,
                market: r.market,
                minPrice: r.minPrice,
                maxPrice: r.maxPrice,
                modalPrice: r.modalPrice,
                unit: r.unit,
                arrivalDate: arrivalDateObj,
                dedupeKey,
                source: 'data.gov.in / AGMARKNET',
                fetchedAt: now,
              },
            },
            upsert: true,
          },
        };
      })
      .filter((op): op is NonNullable<typeof op> => op !== null);

    if (ops.length > 0) {
      await MarketPrice.bulkWrite(ops, { ordered: false }).catch(() => undefined);
      persisted = true;
    }
  }

  const parsedUpdatedAt =
    raw.updated_date && !Number.isNaN(Date.parse(raw.updated_date))
      ? new Date(raw.updated_date).toISOString()
      : now.toISOString();

  return {
    data: {
      providerStatus: 'live',
      providerName: 'data.gov.in / AGMARKNET (Ministry of Agriculture & Farmers Welfare)',
      resourceId: env.DATA_GOV_IN_RESOURCE_ID,
      lastUpdatedAt: parsedUpdatedAt,
      filtersApplied: {
        ...(query.commodity ? { commodity: query.commodity } : {}),
        ...(query.state ? { state: query.state } : {}),
        ...(query.district ? { district: query.district } : {}),
      },
      comparison: buildMarketComparison(dedupedRecords),
      records: dedupedRecords,
      isDemoData: false,
    },
    mode: 'live',
    source: 'data.gov.in / AGMARKNET',
    persisted,
  };
}

function toMarketHistoryRecord(doc: IMarketPrice): MarketPriceRecord {
  const isoDate =
    doc.arrivalDate instanceof Date && !Number.isNaN(doc.arrivalDate.getTime())
      ? doc.arrivalDate.toISOString().slice(0, 10)
      : 'Date unavailable';

  return {
    commodity: doc.commodity,
    canonicalCommodity:
      doc.canonicalCommodity ?? normalizeCommodityName(doc.commodity).canonical,
    variety: doc.variety || 'Standard',
    grade: doc.grade || 'FAQ',
    state: doc.state,
    district: doc.district,
    market: doc.market,
    minPrice: typeof doc.minPrice === 'number' && doc.minPrice > 0 ? doc.minPrice : null,
    maxPrice: typeof doc.maxPrice === 'number' && doc.maxPrice > 0 ? doc.maxPrice : null,
    modalPrice: typeof doc.modalPrice === 'number' && doc.modalPrice > 0 ? doc.modalPrice : null,
    unit: doc.unit || 'INR/Quintal',
    arrivalDate: isoDate,
    source: doc.source,
    fetchedAt:
      doc.fetchedAt instanceof Date && !Number.isNaN(doc.fetchedAt.getTime())
        ? doc.fetchedAt.toISOString()
        : undefined,
    isDemoData: false,
  };
}

export async function getMarketPriceHistory(query: MarketHistoryQuery): Promise<{
  data: MarketHistoryResponseData;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  if (query.fromDate && query.toDate && query.fromDate > query.toDate) {
    throw new AppError(
      'fromDate cannot be later than toDate.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  const filtersApplied = {
    ...(query.commodity ? { commodity: query.commodity } : {}),
    ...(query.state ? { state: query.state } : {}),
    ...(query.district ? { district: query.district } : {}),
    ...(query.fromDate ? { fromDate: query.fromDate } : {}),
    ...(query.toDate ? { toDate: query.toDate } : {}),
  };

  if (!isLiveDatabaseActive()) {
    return {
      data: {
        filtersApplied,
        records: [],
        trend: {
          available: false,
          direction: 'insufficient_data',
          pointCount: 0,
          reason:
            'Historical mandi price records and trends require live MongoDB persistence with verified AGMARKNET observations. Demo Mode does not fabricate historical trends.',
        },
        isDemoData: true,
      },
      mode: 'demo',
      source: 'Demo Mode Notice (No Historical DB Connected)',
      persisted: false,
      disclaimer:
        'DEMO MODE: Historical price records are not persisted or fabricated when MongoDB is disconnected or DEMO_MODE=true.',
    };
  }

  const mongoFilter: Record<string, unknown> = {};
  if (query.commodity) {
    const norm = normalizeCommodityName(query.commodity);
    mongoFilter.$or = [
      { canonicalCommodity: norm.canonical },
      { commodity: new RegExp(`^${escapeRegex(query.commodity)}$`, 'i') },
    ];
  }
  if (query.state) {
    mongoFilter.state = new RegExp(escapeRegex(query.state), 'i');
  }
  if (query.district) {
    mongoFilter.district = new RegExp(escapeRegex(query.district), 'i');
  }
  if (query.fromDate || query.toDate) {
    const range: Record<string, Date> = {};
    if (query.fromDate) range.$gte = new Date(`${query.fromDate}T00:00:00.000Z`);
    if (query.toDate) range.$lte = new Date(`${query.toDate}T23:59:59.999Z`);
    mongoFilter.arrivalDate = range;
  }

  const docs = await MarketPrice.find(mongoFilter)
    .sort({ arrivalDate: 1, fetchedAt: -1 })
    .limit(query.limit);

  const converted = docs
    .map(toMarketHistoryRecord)
    .filter((rec) => {
      if (query.commodity && !commoditiesMatch(query.commodity, rec.commodity)) {
        return false;
      }
      return matchesLocation(query.state, rec.state) && matchesLocation(query.district, rec.district);
    });

  const dedupedChronological = deduplicateRecords(converted).sort((a, b) =>
    a.arrivalDate.localeCompare(b.arrivalDate)
  );

  const trend = computePriceTrend(dedupedChronological);

  return {
    data: {
      filtersApplied,
      records: dedupedChronological,
      trend,
      isDemoData: false,
    },
    mode: 'live',
    source: 'MongoDB Historical Mandi Archive (data.gov.in / AGMARKNET)',
    persisted: true,
  };
}
