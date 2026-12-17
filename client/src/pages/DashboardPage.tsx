import {
  ArrowRight,
  CloudSun,
  Droplets,
  Edit3,
  Factory,
  Landmark,
  MapPin,
  MessageSquare,
  Mic,
  Sprout,
  Store,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  Mic3DOrb,
  StatTile,
  Tilt3DCard,
} from '../components/ui';
import { MODULE_CONFIGS } from '../constants/modules';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../hooks/useLanguage';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  fetchMarketPrices,
  fetchSchemesList,
} from '../services/cropMarketSchemeService';
import { fetchWeatherForecast } from '../services/weatherWaterService';
import type {
  DataMode,
  MarketPricesResponseData,
  SchemeCatalogueItem,
  VoiceKrishiChatTurn,
  WeatherReport,
} from '../types';

export function DashboardPage() {
  const { farmerProfile, healthLoading, isDemoMode, recentRecommendations } = useApp();
  const { t } = useLanguage();

  const [weatherPreview, setWeatherPreview] = useState<WeatherReport | null>(null);
  const [weatherMode, setWeatherMode] = useState<DataMode>('demo');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [marketPreview, setMarketPreview] = useState<MarketPricesResponseData | null>(null);
  const [marketMode, setMarketMode] = useState<DataMode>('demo');
  const [schemesPreview, setSchemesPreview] = useState<SchemeCatalogueItem[]>([]);
  const [recentChatTurns] = useLocalStorage<VoiceKrishiChatTurn[]>(
    'rythuvani_voicekrishi_history',
    []
  );

  const displayName = farmerProfile.name.trim() || t.dashboard.guestFarmer;
  const hasLocation = Boolean(
    farmerProfile.village || farmerProfile.district || farmerProfile.state
  );
  const locationText = [farmerProfile.village, farmerProfile.district, farmerProfile.state]
    .filter(Boolean)
    .join(', ');

  useEffect(() => {
    if (!hasLocation) {
      setWeatherPreview(null);
      setWeatherError(null);
      return;
    }

    let active = true;
    setWeatherLoading(true);
    setWeatherError(null);

    void fetchWeatherForecast({
      farmerId: farmerProfile.id,
      location: locationText,
      village: farmerProfile.village || undefined,
      district: farmerProfile.district || undefined,
      state: farmerProfile.state || undefined,
      locationMode: 'profile',
    })
      .then((res) => {
        if (!active) return;
        setWeatherPreview(res.data);
        setWeatherMode(res.meta.mode);
      })
      .catch((err) => {
        if (!active) return;
        setWeatherError(err instanceof Error ? err.message : 'Weather unavailable');
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    farmerProfile.district,
    farmerProfile.id,
    farmerProfile.state,
    farmerProfile.village,
    hasLocation,
    locationText,
  ]);

  useEffect(() => {
    let active = true;
    void fetchMarketPrices({
      commodity: farmerProfile.mainCrop || undefined,
      state: farmerProfile.state || undefined,
      limit: 5,
    })
      .then((res) => {
        if (!active) return;
        setMarketPreview(res.data);
        setMarketMode(res.meta.mode);
      })
      .catch(() => {
        // Keep null safely if market endpoint fails
      });

    void fetchSchemesList({})
      .then((res) => {
        if (!active) return;
        setSchemesPreview(res.data.schemes.slice(0, 2));
      })
      .catch(() => {
        // Keep empty safely if schemes endpoint fails
      });

    return () => {
      active = false;
    };
  }, [farmerProfile.mainCrop, farmerProfile.state]);

  const latestJalAdvice = recentRecommendations.find((r) => r.moduleId === 'jal-advisor');
  const latestCropAdvice = recentRecommendations.find((r) => r.moduleId === 'crop-doctor');
  const latestRuralIdea = recentRecommendations.find((r) => r.moduleId === 'gram-udyam');

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* 1. Farmer Overview */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="border-agri-300 bg-gradient-to-br from-agri-800 via-agri-700 to-agri-600 text-white lg:col-span-2">
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral" className="border-white/25 bg-white/15 text-white">
                  {t.brand.name} · {t.brand.teluguName}
                </Badge>
                <Badge variant={isDemoMode ? 'demo' : 'live'}>
                  {isDemoMode ? t.status.demoMode : t.status.liveMode}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {t.dashboard.welcomePrefix}, {displayName}!
              </h1>
              <p className="max-w-xl text-sm text-agri-100">
                {hasLocation ? locationText : t.dashboard.completeProfilePrompt}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/profile-setup">
                <Button variant="light" size="md">
                  <Edit3 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  <span>{t.dashboard.editProfile}</span>
                </Button>
              </Link>
              <Link to="/language">
                <Button variant="lightTint" size="md">
                  {t.nav.language}: {farmerProfile.preferredLanguage.toUpperCase()}
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-agri-100 pb-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-agri-700" aria-hidden="true" />
              <h2 className="text-sm font-bold text-agri-950">
                {t.dashboard.profileSummaryTitle}
              </h2>
            </div>
            <Link
              to="/profile-setup"
              className="text-xs font-semibold text-agri-700 hover:underline"
            >
              {t.common.edit}
            </Link>
          </div>
          <dl className="mt-3 space-y-2 text-xs sm:text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{t.profileForm.mainCropLabel}</dt>
              <dd className="font-semibold text-slate-900">
                {farmerProfile.mainCrop || t.common.noDataYet}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{t.profileForm.landAreaLabel}</dt>
              <dd className="font-semibold text-slate-900">
                {farmerProfile.landAreaAcres
                  ? `${farmerProfile.landAreaAcres} ${t.dashboard.acresUnit}`
                  : t.common.noDataYet}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{t.profileForm.soilTypeLabel}</dt>
              <dd className="font-semibold text-slate-900">{farmerProfile.soilType}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{t.profileForm.irrigationMethodLabel}</dt>
              <dd className="font-semibold text-slate-900">{farmerProfile.irrigationMethod}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{t.profileForm.districtLabel}</dt>
              <dd className="inline-flex items-center gap-1 font-semibold text-slate-900">
                <MapPin className="h-3.5 w-3.5 text-agri-600" aria-hidden="true" />
                {farmerProfile.district || t.common.noDataYet}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      {/* Large AI Voice Assistant Card with Prominent 3D Microphone Orb */}
      <Card className="relative overflow-hidden border-agri-300 bg-gradient-to-r from-agri-50 via-white to-earth-50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-agri-300/25 blur-3xl"
        />
        <div className="relative flex flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left">
          <div className="space-y-2">
            <Badge variant={isDemoMode ? 'demo' : 'live'}>
              {isDemoMode ? t.status.demoMode : t.status.liveMode}
            </Badge>
            <h2 className="text-xl font-bold text-agri-950 sm:text-2xl">
              {t.dashboard.voiceCardTitle}
            </h2>
            <p className="max-w-xl text-sm text-slate-700">{t.dashboard.voiceCardSubtitle}</p>
          </div>

          <Link
            to="/voice-krishi"
            className="group shrink-0 py-2"
            aria-label={t.dashboard.tapToSpeak}
          >
            <Mic3DOrb label={t.dashboard.tapToSpeak} />
          </Link>
        </div>
      </Card>

      {/* 2–5. Weather Summary, Crop Recommendations, Water Recommendations, Market Information */}
      {healthLoading || weatherLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            title={t.dashboard.weatherOverviewTitle}
            value={
              weatherPreview
                ? `${weatherPreview.current.temperatureC}°C · ${weatherPreview.daily[0]?.precipitationProbabilityMaxPercent ?? 0}% rain`
                : hasLocation
                  ? weatherError || 'Weather unavailable'
                  : 'Set farm location'
            }
            subtitle={
              weatherPreview
                ? `${weatherPreview.locationLabel} (${weatherPreview.provider})`
                : t.dashboard.completeProfilePrompt
            }
            icon={CloudSun}
            badge={
              weatherPreview ? (
                <Badge variant={weatherMode === 'demo' ? 'demo' : 'live'}>
                  {weatherMode === 'demo' ? t.status.demoMode : t.status.liveMode}
                </Badge>
              ) : undefined
            }
            action={
              <Link
                to="/weather-mitra"
                className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
              >
                {t.modules['weather-mitra'].name}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />

          <StatTile
            title={t.dashboard.cropStatusTitle}
            value={latestCropAdvice ? latestCropAdvice.title : farmerProfile.mainCrop || t.common.noDataYet}
            subtitle={
              latestCropAdvice
                ? latestCropAdvice.summary
                : `${t.profileForm.soilTypeLabel}: ${farmerProfile.soilType}`
            }
            icon={Sprout}
            action={
              <Link
                to="/crop-doctor"
                className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
              >
                {t.modules['crop-doctor'].name}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />

          <StatTile
            title={t.dashboard.irrigationInfoTitle}
            value={latestJalAdvice ? latestJalAdvice.title : farmerProfile.irrigationMethod}
            subtitle={
              latestJalAdvice
                ? latestJalAdvice.summary
                : farmerProfile.landAreaAcres
                  ? `${farmerProfile.landAreaAcres} ${t.dashboard.acresUnit}`
                  : t.dashboard.completeProfilePrompt
            }
            icon={Droplets}
            action={
              <Link
                to="/jal-advisor"
                className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
              >
                {t.modules['jal-advisor'].name}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />

          <StatTile
            title={t.dashboard.marketInfoTitle}
            value={
              marketPreview?.comparison.highestModalPrice
                ? `₹${marketPreview.comparison.highestModalPrice.price}/Qtl`
                : farmerProfile.mainCrop || t.status.sampleDataBadge
            }
            subtitle={
              marketPreview?.comparison.highestModalPrice
                ? `${marketPreview.comparison.highestModalPrice.market} (${marketPreview.providerStatus})`
                : t.guardrails.samplePreviewNote
            }
            icon={Store}
            badge={
              <Badge variant={marketMode === 'live' ? 'live' : 'demo'}>
                {marketMode === 'live' ? t.status.liveMode : t.status.sampleDataBadge}
              </Badge>
            }
            action={
              <Link
                to="/market-mitra"
                className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
              >
                {t.modules['market-mitra'].name}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </section>
      )}

      {/* 6–7. Scheme Information & Rural Opportunities */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-agri-950">
                <Landmark className="h-4 w-4 text-lime-700" aria-hidden="true" />
                <span>{t.modules['scheme-mitra'].name}</span>
              </div>
              <Badge variant="neutral">Official Reference</Badge>
            </div>
            {schemesPreview.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-700">
                {schemesPreview.map((scheme) => (
                  <li key={scheme.id} className="rounded-xl bg-agri-50/70 p-2.5">
                    <span className="font-bold text-agri-950">{scheme.code}:</span>{' '}
                    <span>{scheme.schemeName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">{t.modules['scheme-mitra'].description}</p>
            )}
          </div>
          <Link
            to="/scheme-mitra"
            className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
          >
            <span>{t.modules['scheme-mitra'].tagline}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Card>

        <Card className="flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-agri-950">
                <Factory className="h-4 w-4 text-orange-700" aria-hidden="true" />
                <span>{t.modules['gram-udyam'].name}</span>
              </div>
              <Badge variant={latestRuralIdea?.isSample ? 'demo' : 'neutral'}>
                {latestRuralIdea ? latestRuralIdea.tag : 'Estimates Only'}
              </Badge>
            </div>
            {latestRuralIdea ? (
              <div className="rounded-xl bg-earth-50 p-3 text-xs">
                <p className="font-bold text-slate-900">{latestRuralIdea.title}</p>
                <p className="mt-1 text-slate-600">{latestRuralIdea.summary}</p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-600">
                {t.modules['gram-udyam'].description}
              </p>
            )}
          </div>
          <Link
            to="/gram-udyam"
            className="inline-flex items-center gap-1 text-xs font-bold text-agri-700 hover:underline"
          >
            <span>{t.modules['gram-udyam'].tagline}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Card>
      </section>

      {/* Seven Service Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-agri-950">{t.dashboard.servicesHeading}</h2>
          <Badge variant="neutral">7</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULE_CONFIGS.map((mod) => {
            const Icon = mod.icon;
            const modText = t.modules[mod.id];
            return (
              <Link key={mod.id} to={mod.path} className="group block">
                <Tilt3DCard className="h-full" maxTiltDeg={6}>
                  <div className="flex h-full flex-col justify-between">
                    <div>
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl ${mod.iconBg} ${mod.iconColor} shadow-[0_6px_12px_-4px_rgba(25,63,26,0.22),inset_0_2px_4px_rgba(255,255,255,0.8)] transition-transform duration-200 group-hover:scale-110`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-3 text-base font-bold text-slate-900">{modText.name}</h3>
                      <p className="text-xs font-semibold text-agri-700">{modText.tagline}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {modText.description}
                      </p>
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-agri-700 group-hover:underline">
                      <span>{t.common.openModule}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </div>
                  </div>
                </Tilt3DCard>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 8. Recent AI Conversations & Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-agri-950">
              <MessageSquare className="h-5 w-5 text-agri-700" aria-hidden="true" />
              <span>Recent AI Conversations</span>
            </h2>
            <Link to="/voice-krishi" className="text-xs font-bold text-agri-700 hover:underline">
              {t.common.openModule}
            </Link>
          </div>
          {recentChatTurns.length === 0 ? (
            <EmptyState
              title="No VoiceKrishi chats yet"
              description="Ask a question in VoiceKrishi by voice or text to see recent conversations here."
              action={
                <Link to="/voice-krishi">
                  <Button variant="primary" size="md">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>{t.modules['voice-krishi'].name}</span>
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {recentChatTurns.slice(-3).map((turn) => (
                <Card key={turn.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-agri-900">
                      {turn.role === 'farmer' ? displayName : 'VoiceKrishi'} ·{' '}
                      {turn.language.toUpperCase()}
                    </span>
                    <Badge variant={turn.mode === 'live' ? 'live' : 'demo'}>
                      {turn.mode.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-slate-700">{turn.text}</p>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-agri-950">
            {t.dashboard.recentRecommendationsTitle}
          </h2>
          {recentRecommendations.length === 0 ? (
            <EmptyState
              title={t.dashboard.recentEmptyTitle}
              description={t.dashboard.recentEmptyDesc}
              action={
                <Link to="/jal-advisor">
                  <Button variant="outline" size="md">
                    <Droplets className="h-4 w-4" aria-hidden="true" />
                    <span>{t.modules['jal-advisor'].name}</span>
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {recentRecommendations.slice(0, 3).map((item) => (
                <Card key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-agri-950">{item.title}</span>
                    <Badge variant={item.isSample ? 'demo' : 'live'}>{item.tag}</Badge>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-700">
                    {item.summary}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
