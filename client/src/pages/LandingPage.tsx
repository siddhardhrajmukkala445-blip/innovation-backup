import { ArrowRight, CheckCircle2, Languages, Mic, ShieldCheck, Sprout } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Farm3DShowcase, Tilt3DCard } from '../components/ui';
import { MODULE_CONFIGS } from '../constants/modules';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useLanguage';

export function LandingPage() {
  const { hasCompletedOnboarding } = useApp();
  const t = useTranslation();

  return (
    <div className="animate-fade-in-up space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-agri-600/40 bg-gradient-to-br from-agri-950 via-agri-800 to-agri-600 p-6 text-white shadow-elevated sm:p-10">
        {/* Ambient 3D Highlight Orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-agri-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 right-10 h-64 w-64 rounded-full bg-harvest-500/15 blur-3xl"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Badge variant="neutral" className="border-white/25 bg-white/15 text-white backdrop-blur">
              {t.landing.heroBadge}
            </Badge>

            <div className="space-y-1.5">
              <p className="text-base font-bold text-agri-200 sm:text-lg">
                {t.brand.name} · {t.brand.teluguName}
              </p>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t.landing.heroTitle}
              </h1>
            </div>

            <p className="max-w-2xl text-sm leading-relaxed text-agri-100 sm:text-base">
              {t.landing.heroSubtitle}
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
              <Link to={hasCompletedOnboarding ? '/dashboard' : '/onboarding'} className="w-full sm:w-auto">
                <Button variant="light" size="lg" className="w-full sm:w-auto">
                  <Sprout className="h-5 w-5 text-agri-700" aria-hidden="true" />
                  <span>
                    {hasCompletedOnboarding ? t.landing.openDashboard : t.landing.startOnboarding}
                  </span>
                  <ArrowRight className="h-4 w-4 text-agri-700" aria-hidden="true" />
                </Button>
              </Link>

              <Link to="/language" className="w-full sm:w-auto">
                <Button variant="lightTint" size="lg" className="w-full sm:w-auto">
                  <Languages className="h-5 w-5 text-agri-800" aria-hidden="true" />
                  <span>{t.landing.chooseLanguage}</span>
                </Button>
              </Link>

              <Link to="/voice-krishi" className="w-full sm:w-auto">
                <Button variant="warmLight" size="lg" className="w-full sm:w-auto">
                  <Mic className="h-5 w-5 text-agri-800" aria-hidden="true" />
                  <span>{t.modules['voice-krishi'].name}</span>
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Farm3DShowcase />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-agri-950">{t.landing.modulesHeading}</h2>
          <p className="text-sm text-slate-600">{t.landing.modulesSubheading}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULE_CONFIGS.map((mod) => {
            const Icon = mod.icon;
            const modText = t.modules[mod.id];
            return (
              <Link key={mod.id} to={mod.path} className="group block">
                <Tilt3DCard className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${mod.iconBg} ${mod.iconColor} shadow-[0_6px_14px_-4px_rgba(25,63,26,0.22),inset_0_2px_4px_rgba(255,255,255,0.8)] transition-transform duration-200 group-hover:scale-110`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 group-hover:underline">
                      {t.common.openModule}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">{modText.name}</h3>
                  <p className="text-xs font-semibold text-agri-700">{modText.tagline}</p>
                  <p className="mt-2 text-sm text-slate-600">{modText.description}</p>
                </Tilt3DCard>
              </Link>
            );
          })}
        </div>
      </section>

      <Card className="border-agri-300 bg-gradient-to-br from-earth-50/90 to-white">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-agri-100 text-agri-700 shadow-sm">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-agri-950">{t.landing.trustHeading}</h2>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {t.landing.trustPoints.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-agri-600"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
