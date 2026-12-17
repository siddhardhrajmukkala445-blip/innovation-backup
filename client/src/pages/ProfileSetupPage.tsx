import { ArrowLeft, UserCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { FarmerProfileForm } from '../components/forms/FarmerProfileForm';
import { Card } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useLanguage';
import type { FarmerProfile } from '../types';

export function ProfileSetupPage() {
  const navigate = useNavigate();
  const t = useTranslation();
  const { farmerProfile, saveFarmerProfile, setHasCompletedOnboarding } = useApp();

  const handleSave = async (profile: FarmerProfile) => {
    await saveFarmerProfile(profile);
    setHasCompletedOnboarding(true);
    navigate('/dashboard');
  };

  return (
    <div className="mx-auto max-w-2xl animate-fade-in-up space-y-5">
      <Link
        to="/dashboard"
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-agri-200 bg-white px-3.5 py-2 text-sm font-semibold text-agri-800 shadow-sm hover:bg-agri-50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.nav.backToDashboard}</span>
      </Link>

      <Card>
        <div className="mb-6 flex items-start gap-3 border-b border-agri-100 pb-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-agri-100 text-agri-700">
            <UserCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-agri-950">{t.profileForm.title}</h1>
            <p className="text-sm text-slate-600">{t.profileForm.subtitle}</p>
          </div>
        </div>

        <FarmerProfileForm initialProfile={farmerProfile} onSubmit={handleSave} />
      </Card>
    </div>
  );
}
