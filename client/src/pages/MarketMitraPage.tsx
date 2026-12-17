import { BarChart3, Calendar, RefreshCw, Search, Store, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  ErrorState,
  ModulePageShell,
  SafetyDisclaimer,
} from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useLanguage';
import { ApiClientError } from '../services/api';
import {
  fetchMarketHistory,
  fetchMarketPrices,
  type MarketHistoryQueryParams,
  type MarketPricesQueryParams,
} from '../services/cropMarketSchemeService';
import type {
  DataMode,
  MarketHistoryResponseData,
  MarketPricesResponseData,
} from '../types';

const QUICK_COMMODITIES = [
  'Paddy',
  'Maize',
  'Turmeric',
  'Chilli',
  'Cotton',
  'Groundnut',
];

function formatInrPrice(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 'Not reported';
  }
  return `₹${value.toLocaleString('en-IN')}`;
}

function formatIsoTimestamp(value: string | undefined): string {
  if (!value) return 'Unavailable';
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return 'Unavailable';
  return new Date(parsed).toLocaleString();
}

export function MarketMitraPage() {
  const t = useTranslation();
  const { farmerProfile } = useApp();

  const [commodity, setCommodity] = useState(farmerProfile.mainCrop || '');
  const [stateFilter, setStateFilter] = useState(farmerProfile.state || '');
  const [districtFilter, setDistrictFilter] = useState(farmerProfile.district || '');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const editedFiltersRef = useRef({
    commodity: false,
    state: false,
    district: false,
  });
  const clearedAllRef = useRef(false);
  const hasManualQueryRef = useRef(false);

  const [marketData, setMarketData] = useState<MarketPricesResponseData | null>(null);
  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [dataSource, setDataSource] = useState('');
  const [disclaimer, setDisclaimer] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState<MarketPricesQueryParams>({});

  const [historyData, setHistoryData] = useState<MarketHistoryResponseData | null>(null);
  const [historyMode, setHistoryMode] = useState<DataMode>('demo');
  const [historyDisclaimer, setHistoryDisclaimer] = useState<string | undefined>(undefined);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(async (params: MarketHistoryQueryParams) => {
    if (params.fromDate && params.toDate && params.fromDate > params.toDate) {
      setHistoryError('Start date cannot be later than end date.');
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await fetchMarketHistory(params);
      setHistoryData(res.data);
      setHistoryMode(res.meta.mode);
      setHistoryDisclaimer(res.meta.disclaimer);
    } catch (err) {
      setHistoryError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to load price history.'
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadPrices = useCallback(
    async (params: MarketPricesQueryParams, historyRange?: { fromDate?: string; toDate?: string }) => {
      setLoading(true);
      setError(null);
      setLastQuery(params);

      const historyParams: MarketHistoryQueryParams = {
        commodity: params.commodity,
        state: params.state,
        district: params.district,
        fromDate: historyRange?.fromDate,
        toDate: historyRange?.toDate,
        limit: 30,
      };

      void loadHistory(historyParams);

      try {
        const res = await fetchMarketPrices(params);
        setMarketData(res.data);
        setDataMode(res.meta.mode);
        setDataSource(res.meta.source);
        setDisclaimer(res.meta.disclaimer);
      } catch (err) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Failed to load mandi prices. Please check connection and try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [loadHistory]
  );

  // Sync initial farmer profile filters asynchronously only for unedited fields and never after Show All / manual search
  useEffect(() => {
    if (clearedAllRef.current || hasManualQueryRef.current) {
      return;
    }

    const nextCommodity = editedFiltersRef.current.commodity
      ? commodity
      : farmerProfile.mainCrop || '';
    const nextState = editedFiltersRef.current.state
      ? stateFilter
      : farmerProfile.state || '';
    const nextDistrict = editedFiltersRef.current.district
      ? districtFilter
      : farmerProfile.district || '';

    if (!editedFiltersRef.current.commodity) setCommodity(nextCommodity);
    if (!editedFiltersRef.current.state) setStateFilter(nextState);
    if (!editedFiltersRef.current.district) setDistrictFilter(nextDistrict);

    void loadPrices({
      commodity: nextCommodity.trim() || undefined,
      state: nextState.trim() || undefined,
      district: nextDistrict.trim() || undefined,
    });
    // Intentionally exclude local input values so typing never auto-triggers fetches before Submit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmerProfile.district, farmerProfile.mainCrop, farmerProfile.state, loadPrices]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearedAllRef.current = false;
    hasManualQueryRef.current = true;
    void loadPrices(
      {
        commodity: commodity.trim() || undefined,
        state: stateFilter.trim() || undefined,
        district: districtFilter.trim() || undefined,
      },
      {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }
    );
  };

  const handleClearFilters = () => {
    clearedAllRef.current = true;
    hasManualQueryRef.current = true;
    editedFiltersRef.current = {
      commodity: true,
      state: true,
      district: true,
    };
    setCommodity('');
    setStateFilter('');
    setDistrictFilter('');
    setFromDate('');
    setToDate('');
    void loadPrices({});
  };

  const handleHistoryFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadHistory({
      commodity: commodity.trim() || undefined,
      state: stateFilter.trim() || undefined,
      district: districtFilter.trim() || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      limit: 30,
    });
  };

  const activeFilterSummaryParts: string[] = [];
  if (lastQuery.commodity) activeFilterSummaryParts.push(`Commodity: ${lastQuery.commodity}`);
  if (lastQuery.state) activeFilterSummaryParts.push(`State: ${lastQuery.state}`);
  if (lastQuery.district) activeFilterSummaryParts.push(`District: ${lastQuery.district}`);
  const activeFilterSummary =
    activeFilterSummaryParts.length > 0 ? activeFilterSummaryParts.join(' · ') : 'All Markets';

  return (
    <ModulePageShell
      moduleId="market-mitra"
      badgeVariant={dataMode === 'live' ? 'live' : 'demo'}
      badgeText={dataMode === 'live' ? t.status.liveMode : t.status.sampleDataBadge}
    >
      {disclaimer ? <SafetyDisclaimer message={disclaimer} variant="warning" /> : null}

      <Card className="space-y-3">
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            aria-label="Commodity filter"
            value={commodity}
            onChange={(e) => {
              editedFiltersRef.current.commodity = true;
              clearedAllRef.current = false;
              setCommodity(e.target.value);
            }}
            placeholder="Commodity (e.g., Paddy, Maize, Chilli)"
            className="min-h-[48px] rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
          />
          <input
            type="text"
            aria-label="State filter"
            value={stateFilter}
            onChange={(e) => {
              editedFiltersRef.current.state = true;
              clearedAllRef.current = false;
              setStateFilter(e.target.value);
            }}
            placeholder="State (e.g., Andhra Pradesh)"
            className="min-h-[48px] rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
          />
          <input
            type="text"
            aria-label="District filter"
            value={districtFilter}
            onChange={(e) => {
              editedFiltersRef.current.district = true;
              clearedAllRef.current = false;
              setDistrictFilter(e.target.value);
            }}
            placeholder="District (e.g., Guntur)"
            className="min-h-[48px] rounded-xl border border-agri-200 px-4 py-2 text-base focus:border-agri-600 focus:outline-none"
          />
          <Button type="submit" size="lg" disabled={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search Mandi Rates</span>
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-slate-600">Quick Commodities:</span>
          {QUICK_COMMODITIES.map((item) => {
            const isSelected = commodity.trim().toLowerCase() === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  clearedAllRef.current = false;
                  hasManualQueryRef.current = true;
                  editedFiltersRef.current.commodity = true;
                  setCommodity(item);
                  void loadPrices(
                    {
                      commodity: item,
                      state: stateFilter.trim() || undefined,
                      district: districtFilter.trim() || undefined,
                    },
                    {
                      fromDate: fromDate || undefined,
                      toDate: toDate || undefined,
                    }
                  );
                }}
                className={`min-h-[34px] rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  isSelected
                    ? 'border-agri-700 bg-agri-700 text-white'
                    : 'border-agri-200 bg-agri-50 text-agri-900 hover:bg-agri-100'
                }`}
              >
                {item}
              </button>
            );
          })}
          <Button type="button" variant="ghost" size="sm" onClick={handleClearFilters}>
            Show All
          </Button>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Market Price Lookup Failed"
          message={error}
          onRetry={() =>
            void loadPrices(lastQuery, {
              fromDate: fromDate || undefined,
              toDate: toDate || undefined,
            })
          }
        />
      ) : !marketData ? (
        <EmptyState
          title={t.common.noDataYet}
          description="Try searching by commodity, state, or district."
        />
      ) : (
        <div className="space-y-5">
          {/* Source Attribution & Provider Status */}
          <Card className="bg-agri-50/70">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-agri-950">Provider: {marketData.providerName}</span>
                  <Badge variant={marketData.isDemoData ? 'demo' : 'live'}>
                    {marketData.providerStatus}
                  </Badge>
                </div>
                <p className="text-slate-600">
                  <strong>Source:</strong> {dataSource} · Resource ID: {marketData.resourceId}
                </p>
                <p className="text-slate-600">
                  <strong>Filters Applied:</strong> {activeFilterSummary}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-slate-600">
                  <strong>Last Updated:</strong> {formatIsoTimestamp(marketData.lastUpdatedAt)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Refresh mandi prices"
                  onClick={() =>
                    void loadPrices(lastQuery, {
                      fromDate: fromDate || undefined,
                      toDate: toDate || undefined,
                    })
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </Card>

          {/* Market Comparison Summary */}
          {marketData.records.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Markets Found</span>
                  <BarChart3 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {marketData.comparison.marketCount}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Avg Modal:{' '}
                  {marketData.comparison.averageModalPrice !== undefined
                    ? `${formatInrPrice(marketData.comparison.averageModalPrice)} / Quintal`
                    : 'Not reported'}
                </p>
              </Card>

              {marketData.comparison.highestModalPrice ? (
                <Card>
                  <span className="text-xs font-semibold text-slate-500">
                    Highest Modal Price
                  </span>
                  <p className="mt-2 text-2xl font-extrabold text-agri-700">
                    {formatInrPrice(marketData.comparison.highestModalPrice.price)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {marketData.comparison.highestModalPrice.market} (
                    {marketData.comparison.highestModalPrice.district})
                  </p>
                </Card>
              ) : null}

              {marketData.comparison.lowestMinPrice ? (
                <Card>
                  <span className="text-xs font-semibold text-slate-500">
                    Lowest Min Price
                  </span>
                  <p className="mt-2 text-2xl font-extrabold text-earth-700">
                    {formatInrPrice(marketData.comparison.lowestMinPrice.price)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {marketData.comparison.lowestMinPrice.market} (
                    {marketData.comparison.lowestMinPrice.district})
                  </p>
                </Card>
              ) : null}
            </div>
          ) : null}

          {/* Records Grid */}
          {marketData.records.length === 0 ? (
            <EmptyState
              title="No matching mandi records"
              description={`No mandi records matched (${activeFilterSummary}). Try clearing district or state filters to view available markets.`}
              action={
                <Button type="button" variant="outline" size="md" onClick={handleClearFilters}>
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {marketData.records.map((rec, idx) => (
                <Card key={`${rec.market}-${rec.commodity}-${rec.variety}-${idx}`} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-earth-100 text-earth-700">
                        <Store className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">{rec.market}</h2>
                        <p className="text-xs text-slate-600">
                          {rec.district}, {rec.state}
                        </p>
                      </div>
                    </div>
                    <Badge variant={rec.isDemoData ? 'demo' : 'live'}>
                      {rec.isDemoData ? t.status.sampleDataBadge : rec.arrivalDate}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="neutral">{rec.commodity}</Badge>
                    <span className="text-slate-600">
                      Variety: <strong>{rec.variety}</strong> · Grade: {rec.grade}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-agri-50/70 p-3 text-center">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">Min Price</p>
                      <p className="text-sm font-bold text-slate-900">{formatInrPrice(rec.minPrice)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">Modal Price</p>
                      <p className="text-base font-extrabold text-agri-700">
                        {formatInrPrice(rec.modalPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">Max Price</p>
                      <p className="text-sm font-bold text-slate-900">{formatInrPrice(rec.maxPrice)}</p>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Unit: {rec.unit} · Arrival Date: {rec.arrivalDate}
                  </p>
                </Card>
              ))}
            </div>
          )}

          {/* Price History & Trend */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-agri-700" aria-hidden="true" />
                <h2 className="text-base font-bold text-agri-950">Price History &amp; Trend</h2>
              </div>
              <Badge variant={historyMode === 'live' ? 'live' : 'demo'}>
                {historyMode === 'live' ? 'Live MongoDB Archive' : 'Demo Mode Notice'}
              </Badge>
            </div>

            <form
              onSubmit={handleHistoryFilterSubmit}
              className="flex flex-wrap items-end gap-3 text-xs"
            >
              <label className="flex flex-col gap-1 font-semibold text-slate-600">
                <span>From Date</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-agri-200 px-3 py-1.5 text-sm text-slate-900 focus:border-agri-600 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 font-semibold text-slate-600">
                <span>To Date</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-agri-200 px-3 py-1.5 text-sm text-slate-900 focus:border-agri-600 focus:outline-none"
                />
              </label>
              <Button type="submit" variant="outline" size="sm" disabled={historyLoading}>
                Apply Date Range
              </Button>
            </form>

            {historyError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {historyError}
              </div>
            ) : historyLoading ? (
              <CardSkeleton />
            ) : historyData ? (
              <div className="space-y-3">
                {historyDisclaimer ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {historyDisclaimer}
                  </p>
                ) : null}

                {historyData.trend.available ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-agri-200 bg-agri-50/70 p-3 text-xs">
                      <div className="flex items-center gap-2">
                        {historyData.trend.direction === 'up' ? (
                          <TrendingUp className="h-4 w-4 text-agri-700" aria-hidden="true" />
                        ) : historyData.trend.direction === 'down' ? (
                          <TrendingDown className="h-4 w-4 text-red-700" aria-hidden="true" />
                        ) : (
                          <Minus className="h-4 w-4 text-slate-600" aria-hidden="true" />
                        )}
                        <span className="font-bold text-slate-900">
                          {historyData.trend.direction === 'up'
                            ? 'Rising Trend'
                            : historyData.trend.direction === 'down'
                              ? 'Falling Trend'
                              : 'Stable Trend'}
                        </span>
                        <Badge variant="live">
                          {historyData.trend.changePercent !== undefined
                            ? `${historyData.trend.changePercent > 0 ? '+' : ''}${historyData.trend.changePercent}%`
                            : '0%'}
                        </Badge>
                      </div>
                      <span className="text-slate-600">
                        {historyData.trend.firstDate} ({formatInrPrice(historyData.trend.firstModalPrice)})
                        {' → '}
                        {historyData.trend.lastDate} ({formatInrPrice(historyData.trend.lastModalPrice)})
                        {' · '}
                        {historyData.trend.pointCount} dates
                      </span>
                    </div>

                    <div className="space-y-2">
                      {historyData.records.map((item, idx) => (
                        <div
                          key={`${item.market}-${item.arrivalDate}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-agri-100 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{item.arrivalDate}</span>
                            <span className="text-slate-600">
                              {' '}
                              · {item.market} ({item.district}, {item.state}) · {item.commodity}
                            </span>
                          </div>
                          <span className="font-bold text-agri-800">
                            Modal: {formatInrPrice(item.modalPrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-agri-100 bg-slate-50 p-3 text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">
                      Insufficient historical observations to calculate a price trend
                    </p>
                    <p className="mt-1">
                      {historyData.trend.reason ||
                        'Historical price trends require at least 2 dated live AGMARKNET observations stored in MongoDB.'}
                    </p>
                  </div>
                )}
              </div>
            ) : null}
          </Card>
        </div>
      )}
    </ModulePageShell>
  );
}
