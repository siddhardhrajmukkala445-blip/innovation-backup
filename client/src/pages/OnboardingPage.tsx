import { ArrowLeft, ShieldCheck, Sprout } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { FarmerProfileForm } from '../components/forms/FarmerProfileForm';
import { Button, Card } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useLanguage';
import type { FarmerProfile } from '../types';

export function OnboardingPage() {
  const navigate = useNavigate();
  const t = useTranslation();
  const { farmerProfile, saveFarmerProfile, setHasCompletedOnboarding } = useApp();

  const handleComplete = async (profile: FarmerProfile) => {
    await saveFarmerProfile(profile);
    setHasCompletedOnboarding(true);
    navigate('/dashboard');
  };

  return (
    <div className="mx-auto max-w-2xl animate-fade-in-up space-y-6">
      <Link
        to="/"
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-agri-200 bg-white px-3.5 py-2 text-sm font-semibold text-agri-800 shadow-sm hover:bg-agri-50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.nav.home}</span>
      </Link>
      <Card className="border-agri-300 bg-gradient-to-r from-agri-50 to-earth-50">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-agri-600 text-white">
            <Sprout className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-agri-950 sm:text-2xl">{t.onboarding.title}</h1>
            <p className="text-sm text-slate-700">{t.onboarding.subtitle}</p>
          </div>
        </div>
      </Card>

      <Card>
        <FarmerProfileForm
          initialProfile={farmerProfile}
          onSubmit={handleComplete}
          stepped
          submitLabel={t.onboarding.completeButton}
        />
      </Card>

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-agri-200 bg-white px-4 py-3 text-xs text-slate-600 sm:flex-row">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
          <span>{t.onboarding.noOtpNote}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
          {t.onboarding.skipToDashboard}
        </Button>
      </div>
    </div>
  );
}
