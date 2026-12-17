import { CalendarCheck2, ExternalLink, FileText, Landmark, Search } from 'lucide-react';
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
  fetchSchemeById,
  fetchSchemesList,
} from '../services/cropMarketSchemeService';
import type { SchemeCatalogueItem } from '../types';

const FALLBACK_STATES = ['Andhra Pradesh', 'Telangana', 'Odisha', 'Maharashtra'];

export function SchemeMitraPage() {
  const t = useTranslation();
  const { farmerProfile } = useApp();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'' | 'central' | 'state'>('');
  const [selectedState, setSelectedState] = useState(farmerProfile.state || '');

  const editedStateRef = useRef(false);
  const detailCacheRef = useRef<Map<string, SchemeCatalogueItem>>(new Map());
  const inFlightDetailIdRef = useRef<string | null>(null);

  const [schemes, setSchemes] = useState<SchemeCatalogueItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [availableStates, setAvailableStates] = useState<string[]>(FALLBACK_STATES);
  const [dataSource, setDataSource] = useState('');
  const [disclaimer, setDisclaimer] = useState<string>(t.guardrails.schemeEligibilityNote);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedScheme, setSelectedScheme] = useState<SchemeCatalogueItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Sync profile state asynchronously only if user has not manually chosen/cleared state filter
  useEffect(() => {
    if (!editedStateRef.current) {
      setSelectedState(farmerProfile.state || '');
    }
  }, [farmerProfile.state]);

  const loadSchemes = useCallback(
    async (overrides?: {
      q?: string;
      category?: string;
      level?: '' | 'central' | 'state';
      state?: string;
    }) => {
      const effectiveQ = overrides?.q !== undefined ? overrides.q : query;
      const effectiveCategory =
        overrides?.category !== undefined ? overrides.category : selectedCategory;
      const effectiveLevel = overrides?.level !== undefined ? overrides.level : selectedLevel;
      const effectiveState = overrides?.state !== undefined ? overrides.state : selectedState;

      setLoading(true);
      setError(null);
      try {
        const res = await fetchSchemesList({
          q: effectiveQ.trim() || undefined,
          category: effectiveCategory || undefined,
          level: effectiveLevel || undefined,
          state: effectiveState.trim() || undefined,
        });
        setSchemes(res.data.schemes);
        setCategories(res.data.categories);
        if (res.data.states && res.data.states.length > 0) {
          setAvailableStates(res.data.states);
        }
        setDataSource(res.meta.source);
        if (res.meta.disclaimer) {
          setDisclaimer(res.meta.disclaimer);
        }

        // Prevent stale detail card: keep active scheme only if still in filtered list, else select first match or clear
        setSelectedScheme((prev) => {
          if (prev && res.data.schemes.some((s) => s.id === prev.id)) {
            return prev;
          }
          return res.data.schemes[0] ?? null;
        });
      } catch (err) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Failed to load verified scheme catalogue.'
        );
      } finally {
        setLoading(false);
      }
    },
    [query, selectedCategory, selectedLevel, selectedState]
  );

  useEffect(() => {
    void loadSchemes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, selectedLevel, selectedState]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadSchemes();
  };

  const handleResetFilters = () => {
    editedStateRef.current = true;
    setQuery('');
    setSelectedCategory('');
    setSelectedLevel('');
    setSelectedState('');
    void loadSchemes({ q: '', category: '', level: '', state: '' });
  };

  const handleOpenDetail = async (id: string) => {
    const cached = detailCacheRef.current.get(id);
    if (cached) {
      setSelectedScheme(cached);
      return;
    }

    if (inFlightDetailIdRef.current === id) {
      return;
    }

    inFlightDetailIdRef.current = id;
    setDetailLoading(true);
    try {
      const res = await fetchSchemeById(id);
      detailCacheRef.current.set(id, res.data);
      setSelectedScheme(res.data);
    } catch {
      const fallback = schemes.find((s) => s.id === id) ?? null;
      setSelectedScheme(fallback);
    } finally {
      inFlightDetailIdRef.current = null;
      setDetailLoading(false);
    }
  };

  const stateOptions = Array.from(
    new Set([
      ...availableStates,
      ...(farmerProfile.state.trim() ? [farmerProfile.state.trim()] : []),
    ])
  );

  return (
    <ModulePageShell
      moduleId="scheme-mitra"
      badgeVariant="live"
      badgeText="Verified Official Catalogue"
    >
      <SafetyDisclaimer message={disclaimer} variant="warning" />

      <Card className="space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-700"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search schemes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search schemes (e.g., PM-KISAN, Annadata, Rythu Bharosa)..."
              className="min-h-[48px] w-full rounded-xl border border-agri-200 pl-10 pr-4 text-base focus:border-agri-600 focus:outline-none"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by scheme category"
            className="min-h-[48px] rounded-xl border border-agri-200 bg-white px-4 py-2 text-sm font-semibold focus:border-agri-600 focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedState}
            onChange={(e) => {
              editedStateRef.current = true;
              setSelectedState(e.target.value);
            }}
            aria-label="Filter by state"
            className="min-h-[48px] rounded-xl border border-agri-200 bg-white px-4 py-2 text-sm font-semibold focus:border-agri-600 focus:outline-none"
          >
            <option value="">All States</option>
            {stateOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as '' | 'central' | 'state')}
              aria-label="Filter by government level"
              className="min-h-[48px] flex-1 rounded-xl border border-agri-200 bg-white px-3 py-2 text-sm font-semibold focus:border-agri-600 focus:outline-none"
            >
              <option value="">All Levels</option>
              <option value="central">Central</option>
              <option value="state">State</option>
            </select>
            <Button type="submit" size="lg">
              Search
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Showing <strong>{schemes.length}</strong> verified scheme
            {schemes.length === 1 ? '' : 's'}
            {selectedState ? ` for ${selectedState}` : ''}
            {dataSource ? ` · ${dataSource}` : ''}
          </span>
          {(query || selectedCategory || selectedLevel || selectedState) ? (
            <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters}>
              Clear All Filters
            </Button>
          ) : null}
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to Load Schemes"
          message={error}
          onRetry={() => void loadSchemes()}
        />
      ) : schemes.length === 0 ? (
        <EmptyState
          title="No matching schemes"
          description="Try clearing the search text, state, level, or category filter to view all verified central and state schemes."
          action={
            <Button type="button" variant="outline" size="md" onClick={handleResetFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Scheme Catalogue List */}
          <div className="space-y-3 lg:col-span-2">
            {schemes.map((scheme) => {
              const active = selectedScheme?.id === scheme.id;
              return (
                <button
                  key={scheme.id}
                  type="button"
                  onClick={() => void handleOpenDetail(scheme.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-agri-600 bg-white ring-2 ring-agri-200 shadow-elevated'
                      : 'border-agri-200 bg-white hover:border-agri-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                      <Landmark className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Badge variant={scheme.level === 'state' ? 'live' : 'neutral'}>
                        {scheme.level === 'state' ? 'State' : 'Central'}
                      </Badge>
                      <Badge variant="neutral">{scheme.category}</Badge>
                    </div>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-slate-900">
                    {scheme.schemeName}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-agri-700">
                    {scheme.stateApplicability}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                    {scheme.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Scheme Full Verified Detail */}
          <div className="lg:col-span-3">
            {detailLoading ? (
              <CardSkeleton />
            ) : selectedScheme ? (
              <Card className="space-y-5">
                <div className="space-y-2 border-b border-agri-100 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="live">{selectedScheme.code}</Badge>
                      <Badge variant="neutral">
                        {selectedScheme.level === 'state' ? 'State Scheme' : 'Central Scheme'}
                      </Badge>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <CalendarCheck2 className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                      Last Verified: {selectedScheme.lastVerifiedDate}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-agri-950">
                    {selectedScheme.schemeName}
                  </h2>
                  <p className="text-xs font-semibold text-agri-700">
                    Applicability: {selectedScheme.stateApplicability}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-700">
                    {selectedScheme.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-agri-900">Benefits</h3>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-slate-800">
                    {selectedScheme.benefits.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-agri-900">
                    Indicative Eligibility Criteria
                  </h3>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {selectedScheme.eligibilityCriteria.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-agri-900">
                    <FileText className="h-4 w-4 text-agri-700" aria-hidden="true" />
                    <span>Required Documents</span>
                  </h3>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {selectedScheme.requiredDocuments.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-agri-900">Application Process</h3>
                  <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-700">
                    {selectedScheme.applicationProcess.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-agri-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Official Source: {selectedScheme.officialSourceUrl}
                  </span>
                  <a
                    href={selectedScheme.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-agri-600 px-4 py-2 text-sm font-bold text-white hover:bg-agri-700"
                  >
                    <span>Verify &amp; Apply on Official Portal</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </Card>
            ) : null}
          </div>
        </div>
      )}
    </ModulePageShell>
  );
}
