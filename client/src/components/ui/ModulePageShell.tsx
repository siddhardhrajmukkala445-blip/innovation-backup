import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getModuleConfig } from '../../constants/modules';
import { useApp } from '../../hooks/useApp';
import { useTranslation } from '../../hooks/useLanguage';
import type { ModuleId } from '../../types';
import { Badge } from './Badge';

interface ModulePageShellProps {
  moduleId: ModuleId;
  badgeText?: string;
  badgeVariant?: 'live' | 'demo' | 'neutral' | 'warning';
  children: ReactNode;
}

export function ModulePageShell({
  moduleId,
  badgeText,
  badgeVariant,
  children,
}: ModulePageShellProps) {
  const { isDemoMode } = useApp();
  const t = useTranslation();
  const config = getModuleConfig(moduleId);
  const moduleText = t.modules[moduleId];
  const Icon = config.icon;

  const resolvedVariant = badgeVariant ?? (isDemoMode ? 'demo' : 'live');
  const resolvedBadge = badgeText ?? (isDemoMode ? t.status.demoMode : t.status.liveMode);

  return (
    <div className="animate-fade-in-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-agri-200 bg-white/95 px-3.5 py-2 text-sm font-semibold text-agri-800 shadow-card transition-all hover:-translate-y-0.5 hover:bg-agri-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.nav.backToDashboard}</span>
        </Link>
        <Badge variant={resolvedVariant}>{resolvedBadge}</Badge>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-agri-200/90 bg-gradient-to-br from-white via-agri-50/60 to-earth-50/70 p-5 shadow-card-3d sm:p-6">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-agri-300/20 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${config.iconBg} ${config.iconColor} shadow-[0_8px_18px_-6px_rgba(25,63,26,0.28),inset_0_2px_4px_rgba(255,255,255,0.8)]`}
          >
            <Icon className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-agri-950">{moduleText.name}</h1>
            <p className="text-sm font-semibold text-agri-700">{moduleText.tagline}</p>
            <p className="text-sm text-slate-600">{moduleText.description}</p>
          </div>
        </div>
      </section>

      {children}
    </div>
  );
}
