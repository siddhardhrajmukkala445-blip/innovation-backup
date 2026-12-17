import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AppProvider } from './contexts/AppContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CropDoctorPage } from './pages/CropDoctorPage';
import { DashboardPage } from './pages/DashboardPage';
import { GramUdyamPage } from './pages/GramUdyamPage';
import { JalAdvisorPage } from './pages/JalAdvisorPage';
import { LandingPage } from './pages/LandingPage';
import { LanguageSelectionPage } from './pages/LanguageSelectionPage';
import { MarketMitraPage } from './pages/MarketMitraPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { ProfileSetupPage } from './pages/ProfileSetupPage';
import { SchemeMitraPage } from './pages/SchemeMitraPage';
import { VoiceKrishiPage } from './pages/VoiceKrishiPage';
import { WeatherMitraPage } from './pages/WeatherMitraPage';

export function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/language" element={<LanguageSelectionPage />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/profile-setup" element={<ProfileSetupPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/voice-krishi" element={<VoiceKrishiPage />} />
              <Route path="/jal-advisor" element={<JalAdvisorPage />} />
              <Route path="/crop-doctor" element={<CropDoctorPage />} />
              <Route path="/weather-mitra" element={<WeatherMitraPage />} />
              <Route path="/market-mitra" element={<MarketMitraPage />} />
              <Route path="/scheme-mitra" element={<SchemeMitraPage />} />
              <Route path="/gram-udyam" element={<GramUdyamPage />} />
              <Route path="/settings" element={<ProfileSettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  );
}

export default App;
