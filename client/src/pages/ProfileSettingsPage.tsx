import { RefreshCw, RotateCcw, Server, Settings2, Type } from 'lucide-react';
import { FarmerProfileForm } from '../components/forms/FarmerProfileForm';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  ErrorState,
} from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../hooks/useLanguage';
import { SUPPORTED_LANGUAGES } from '../types';

export function ProfileSettingsPage() {
  const { language, t } = useLanguage();
  const {
    farmerProfile,
    profileSyncing,
    profileSyncError,
    saveFarmerProfile,
    ensureFarmerSynced,
    updatePreferredLanguage,
    clearFarmerProfile,
    largeTextMode,
    setLargeTextMode,
    health,
    healthLoading,
    healthError,
    refreshHealth,
  } = useApp();

  return (
    <div className="animate-fade-in-up space-y-6">
      <Card>
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-agri-100 text-agri-700">
            <Settings2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-agri-950">{t.settingsPage.title}</h1>
            <p className="text-sm text-slate-600">{t.settingsPage.subtitle}</p>
          </div>
        </div>
      </Card>

      {profileSyncError ? (
        <ErrorState
          title="Profile Synchronization Error"
          message={profileSyncError}
          onRetry={() => {
            void ensureFarmerSynced({ throwOnError: false });
          }}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-4 text-lg font-bold text-agri-950">{t.profileForm.title}</h2>
            <FarmerProfileForm
              initialProfile={farmerProfile}
              onSubmit={saveFarmerProfile}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-agri-950">
              {t.settingsPage.languageSectionTitle}
            </h2>
            <div className="grid gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={profileSyncing}
                    onClick={() => {
                      void updatePreferredLanguage(lang.code).catch(() => {
                        // Error is recorded in profileSyncError banner
                      });
                    }}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
                      active
                        ? 'border-agri-600 bg-agri-600 text-white'
                        : 'border-agri-200 bg-white text-slate-800 hover:bg-agri-50'
                    }`}
                  >
                    <span>{lang.nativeName}</span>
                    <span className={`text-xs ${active ? 'text-agri-100' : 'text-slate-500'}`}>
                      {lang.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Type className="h-4 w-4 text-agri-700" aria-hidden="true" />
              <h2 className="text-base font-bold text-agri-950">
                {t.settingsPage.accessibilityTitle}
              </h2>
            </div>
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-agri-200 bg-agri-50/50 p-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {t.settingsPage.largeTextLabel}
                </p>
                <p className="text-xs text-slate-600">{t.settingsPage.largeTextDesc}</p>
              </div>
              <input
                type="checkbox"
                checked={largeTextMode}
                onChange={(e) => setLargeTextMode(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-agri-300 text-agri-600 focus:ring-agri-500"
              />
            </label>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-agri-700" aria-hidden="true" />
                <h2 className="text-base font-bold text-agri-950">
                  {t.settingsPage.systemStatusTitle}
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void refreshHealth()}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.settingsPage.refreshStatus}</span>
              </Button>
            </div>

            {healthLoading ? (
              <CardSkeleton />
            ) : healthError || !health ? (
              <ErrorState
                message={healthError ?? t.status.backendUnavailable}
                onRetry={() => void refreshHealth()}
              />
            ) : (
              <ul className="space-y-2 text-xs">
                <li className="flex items-center justify-between">
                  <span className="text-slate-600">Mode</span>
                  <Badge variant={health.demoMode.enabled ? 'demo' : 'live'}>
                    {health.demoMode.enabled ? t.status.demoMode : t.status.liveMode}
                  </Badge>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-slate-600">Database</span>
                  <Badge variant={health.database.connected ? 'live' : 'demo'}>
                    {health.database.statusLabel}
                  </Badge>
                </li>
                {Object.entries(health.capabilities).map(([key, cap]) => (
                  <li key={key} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-600">{cap.provider}</span>
                    <Badge variant={cap.configured ? 'live' : 'demo'}>
                      {cap.mode.toUpperCase()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-3 border-red-200">
            <h2 className="text-base font-bold text-red-900">
              {t.settingsPage.resetProfileLabel}
            </h2>
            <p className="text-xs text-slate-600">{t.settingsPage.resetProfileDesc}</p>
            <Button variant="outline" size="md" onClick={clearFarmerProfile} className="w-full">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.settingsPage.resetButton}</span>
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
