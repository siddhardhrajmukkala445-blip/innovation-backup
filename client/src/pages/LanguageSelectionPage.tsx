import { ArrowLeft, ArrowRight, Check, Languages } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, Card } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../hooks/useLanguage';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../types';

export function LanguageSelectionPage() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const { updatePreferredLanguage, hasCompletedOnboarding } = useApp();
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSelect = async (code: LanguageCode) => {
    setSyncError(null);
    try {
      await updatePreferredLanguage(code);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Language updated locally, but backend profile sync failed.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in-up space-y-6">
      <Link
        to="/"
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-agri-200 bg-white px-3.5 py-2 text-sm font-semibold text-agri-800 shadow-sm hover:bg-agri-50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.nav.home}</span>
      </Link>
      <Card className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-agri-100 text-agri-700">
          <Languages className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-agri-950">{t.languagePage.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.languagePage.subtitle}</p>
      </Card>

      {syncError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {syncError}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleSelect(lang.code)}
              className={`flex min-h-[96px] items-center justify-between rounded-2xl border p-5 text-left transition-all duration-200 active:translate-y-[2px] ${
                isSelected
                  ? 'border-agri-700 bg-gradient-to-br from-agri-500 to-agri-700 text-white shadow-[0_6px_0_#193f1a,0_14px_26px_-8px_rgba(25,63,26,0.4)]'
                  : 'border-agri-200 bg-white/95 text-slate-900 shadow-card-3d hover:-translate-y-0.5 hover:border-agri-400 hover:bg-agri-50'
              }`}
            >
              <div>
                <p className="text-xl font-bold">{lang.nativeName}</p>
                <p className={`text-sm font-medium ${isSelected ? 'text-agri-100' : 'text-slate-600'}`}>
                  {lang.name} · {lang.regionHint}
                </p>
              </div>
              {isSelected ? (
                <Badge variant="neutral" className="border-white/30 bg-white text-agri-800">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.languagePage.selectedLabel}
                </Badge>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Button
          variant="outline"
          size="lg"
          onClick={() => navigate('/dashboard')}
        >
          {t.languagePage.continueToDashboard}
        </Button>

        <Button
          variant="primary"
          size="lg"
          onClick={() => navigate(hasCompletedOnboarding ? '/dashboard' : '/onboarding')}
        >
          <span>
            {hasCompletedOnboarding
              ? t.languagePage.continueToDashboard
              : t.languagePage.continueToOnboarding}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
