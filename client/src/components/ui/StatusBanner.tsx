import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import { useTranslation } from '../../hooks/useLanguage';
import { Badge } from './Badge';

export function StatusBanner() {
  const {
    health,
    healthLoading,
    healthError,
    profileSyncError,
    profileSyncing,
    ensureFarmerSynced,
  } = useApp();
  const t = useTranslation();

  let statusStrip;

  if (healthLoading) {
    statusStrip = (
      <div className="border-b border-agri-200 bg-agri-100/80 px-4 py-2 text-xs text-agri-950">
        <div className="agri-container flex items-center justify-between">
          <span>{t.status.checkingBackend}</span>
        </div>
      </div>
    );
  } else if (healthError || !health) {
    statusStrip = (
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
        <div className="agri-container flex flex-wrap items-center gap-2 leading-snug">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <Badge variant="demo">{t.status.demoMode}</Badge>
          <span>{t.status.backendUnavailable}</span>
        </div>
      </div>
    );
  } else if (health.demoMode.enabled) {
    statusStrip = (
      <div className="border-b border-harvest-500/40 bg-harvest-100/90 px-4 py-2 text-xs text-earth-950">
        <div className="agri-container flex flex-wrap items-center gap-2 leading-snug">
          <AlertCircle className="h-4 w-4 shrink-0 text-earth-800" aria-hidden="true" />
          <Badge variant="demo">{t.status.demoMode}</Badge>
          <span className="font-medium">{health.demoMode.reason}</span>
        </div>
      </div>
    );
  } else {
    statusStrip = (
      <div className="border-b border-agri-200 bg-agri-100/80 px-4 py-2 text-xs text-agri-950">
        <div className="agri-container flex flex-wrap items-center gap-2 leading-snug">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
          <Badge variant="live">{t.status.liveMode}</Badge>
          <span className="font-medium">{t.status.liveReady}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {statusStrip}
      {profileSyncError ? (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-900"
        >
          <div className="agri-container flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <span className="font-medium">Profile sync warning: {profileSyncError}</span>
            </div>
            <button
              type="button"
              disabled={profileSyncing}
              onClick={() => void ensureFarmerSynced({ throwOnError: false })}
              className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>{profileSyncing ? t.common.loading : t.common.retry}</span>
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
