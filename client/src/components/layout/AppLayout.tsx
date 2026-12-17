import {
  CloudSun,
  Home,
  Landmark,
  Languages,
  LayoutDashboard,
  Menu,
  Mic,
  Sprout,
  Store,
  UserCircle,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { MODULE_CONFIGS } from '../../constants/modules';
import { useApp } from '../../hooks/useApp';
import { useTranslation } from '../../hooks/useLanguage';
import { Badge, LanguageSelector, StatusBanner } from '../ui';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isDemoMode } = useApp();
  const t = useTranslation();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const desktopLinks = [
    { to: '/', label: t.nav.home, icon: Home },
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/voice-krishi', label: t.nav.voice, icon: Mic },
    { to: '/weather-mitra', label: t.nav.weather, icon: CloudSun },
    { to: '/market-mitra', label: t.nav.market, icon: Store },
    { to: '/scheme-mitra', label: t.nav.schemes, icon: Landmark },
    { to: '/settings', label: t.nav.profile, icon: UserCircle },
  ];

  const mobileLinks = [
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/weather-mitra', label: t.nav.weather, icon: CloudSun },
    { to: '/voice-krishi', label: t.nav.voice, icon: Mic, isPrimary: true },
    { to: '/market-mitra', label: t.nav.market, icon: Store },
    { to: '/settings', label: t.nav.profile, icon: UserCircle },
  ];

  return (
    <div className="flex min-h-screen flex-col pb-24 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-agri-200/90 bg-white/95 shadow-sm backdrop-blur-xl">
        <div className="agri-container flex min-h-[72px] items-center justify-between gap-3 py-2.5">
          {/* Brand Logo + Telugu Name + Tagline (Never Clipped) */}
          <Link to="/" className="group flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-agri-400 via-agri-600 to-agri-800 text-white shadow-orb-3d transition-transform duration-200 group-hover:scale-105">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="whitespace-nowrap text-base font-extrabold tracking-tight text-agri-950 sm:text-lg">
                  {t.brand.name}
                </span>
                <span className="whitespace-nowrap text-xs font-bold text-agri-700 sm:text-sm">
                  {t.brand.teluguName}
                </span>
                <Badge variant={isDemoMode ? 'demo' : 'live'} className="shrink-0">
                  {isDemoMode ? t.status.demoMode : t.status.liveMode}
                </Badge>
              </div>
              <p className="mt-0.5 text-[11px] font-medium leading-tight text-slate-600 sm:text-xs">
                {t.brand.tagline}
              </p>
            </div>
          </Link>

          {/* Desktop Single-Row Navigation (Non-Wrapping) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 xl:flex"
          >
            {desktopLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-agri-700 text-white shadow-sm'
                        : 'text-agri-900 hover:bg-agri-50 hover:text-agri-950'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls: Language Selector + Tablet/Mobile Menu Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSelector />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="responsive-nav-drawer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-agri-300 bg-white px-2.5 text-agri-900 shadow-sm transition-colors hover:bg-agri-50 xl:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Collapsible Navigation Drawer */}
        {mobileMenuOpen ? (
          <div
            id="responsive-nav-drawer"
            className="border-t border-agri-200 bg-white/95 px-4 py-4 shadow-elevated backdrop-blur-xl xl:hidden"
          >
            <div className="agri-container space-y-4 px-0">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {[
                  { to: '/', label: t.nav.home, icon: Home },
                  { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
                  { to: '/language', label: t.nav.language, icon: Languages },
                  { to: '/onboarding', label: t.nav.onboarding, icon: Sprout },
                  { to: '/settings', label: t.nav.profile, icon: UserCircle },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                          isActive
                            ? 'border-agri-700 bg-agri-700 text-white'
                            : 'border-agri-200 bg-agri-50/70 text-agri-950 hover:bg-agri-100'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-agri-100 pt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-agri-800">
                  {t.dashboard.servicesHeading}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {MODULE_CONFIGS.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <NavLink
                        key={mod.id}
                        to={mod.path}
                        className={({ isActive }) =>
                          `flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            isActive
                              ? 'border-agri-700 bg-agri-700 text-white'
                              : 'border-agri-200 bg-white text-agri-950 hover:bg-agri-50'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.modules[mod.id].name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <StatusBanner />
      </header>

      <main className="agri-container flex-1 py-5 sm:py-8">{children}</main>

      <footer className="border-t border-agri-200 bg-white py-5 text-xs text-slate-600">
        <div className="agri-container flex flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <div>
            <span className="font-bold text-agri-900">
              {t.brand.name} ({t.brand.teluguName})
            </span>{' '}
            · <span>{t.brand.tagline}</span>
          </div>
          <span>{t.brand.footerNote}</span>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-3 bottom-3 z-40 rounded-2xl border border-white/80 bg-white/95 px-2 py-1.5 shadow-elevated backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center gap-1">
          {mobileLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  item.isPrimary
                    ? `flex min-h-[54px] -translate-y-1.5 flex-col items-center justify-center rounded-2xl px-1 py-1 text-[11px] font-bold transition-transform active:scale-95 ${
                        isActive
                          ? 'bg-gradient-to-br from-agri-500 to-agri-800 text-white shadow-orb-3d'
                          : 'bg-gradient-to-br from-agri-400 to-agri-700 text-white shadow-orb-3d'
                      }`
                    : `flex min-h-[52px] flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                        isActive
                          ? 'bg-agri-100 text-agri-950 shadow-inner'
                          : 'text-slate-700 hover:bg-agri-50 hover:text-agri-950'
                      }`
                }
              >
                <Icon className="mb-0.5 h-5 w-5" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
