import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { removeLocalStorageKey, useLocalStorage } from '../hooks/useLocalStorage';
import { fetchHealthStatus } from '../services/healthService';
import {
  isFarmerProfileComplete,
  serverDtoToFarmerProfile,
  syncFarmerProfileToBackend,
  verifyOrRecoverFarmerProfile,
} from '../services/voiceKrishiService';
import type {
  FarmerProfile,
  HealthStatusData,
  LanguageCode,
  RecommendationItem,
  ResponseMeta,
} from '../types';

export const DEFAULT_FARMER_PROFILE: FarmerProfile = {
  name: '',
  village: '',
  district: '',
  state: '',
  landAreaAcres: '',
  mainCrop: '',
  soilType: 'Red Soil',
  irrigationMethod: 'Drip Irrigation',
  preferredLanguage: 'en',
};

export interface AppContextValue {
  health: HealthStatusData | null;
  healthMeta: ResponseMeta | null;
  healthLoading: boolean;
  healthError: string | null;
  refreshHealth: () => Promise<void>;
  isDemoMode: boolean;
  farmerProfile: FarmerProfile;
  profileSyncing: boolean;
  profileSyncError: string | null;
  clearProfileSyncError: () => void;
  saveFarmerProfile: (profile: FarmerProfile) => Promise<FarmerProfile>;
  ensureFarmerSynced: (options?: { throwOnError?: boolean }) => Promise<FarmerProfile | null>;
  updatePreferredLanguage: (code: LanguageCode) => Promise<void>;
  clearFarmerProfile: () => void;
  hasCompletedOnboarding: boolean;
  setHasCompletedOnboarding: (completed: boolean) => void;
  largeTextMode: boolean;
  setLargeTextMode: (enabled: boolean) => void;
  recentRecommendations: RecommendationItem[];
  addRecommendation: (item: RecommendationItem) => void;
}

export const AppContext = createContext<AppContextValue | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export function AppProvider({ children }: AppProviderProps) {
  const { language, setLanguage } = useLanguage();
  const [health, setHealth] = useState<HealthStatusData | null>(null);
  const [healthMeta, setHealthMeta] = useState<ResponseMeta | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [farmerProfile, setFarmerProfile] = useLocalStorage<FarmerProfile>(
    'rythuvani_farmer_profile',
    { ...DEFAULT_FARMER_PROFILE, preferredLanguage: language }
  );
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useLocalStorage<boolean>(
    'rythuvani_onboarded',
    false
  );
  const [largeTextMode, setLargeTextMode] = useLocalStorage<boolean>(
    'rythuvani_large_text',
    false
  );
  const [recentRecommendations, setRecentRecommendations] = useLocalStorage<
    RecommendationItem[]
  >('rythuvani_recent_recommendations', []);

  const [profileSyncing, setProfileSyncing] = useState<boolean>(false);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);

  const farmerProfileRef = useRef(farmerProfile);
  farmerProfileRef.current = farmerProfile;
  const hasCompletedOnboardingRef = useRef(hasCompletedOnboarding);
  hasCompletedOnboardingRef.current = hasCompletedOnboarding;
  const syncInFlightRef = useRef<Promise<FarmerProfile | null> | null>(null);

  const clearProfileSyncError = useCallback(() => {
    setProfileSyncError(null);
  }, []);

  const addRecommendation = useCallback(
    (item: RecommendationItem) => {
      setRecentRecommendations((prev) => {
        const filtered = prev.filter((existing) => existing.id !== item.id);
        return [item, ...filtered].slice(0, 6);
      });
    },
    [setRecentRecommendations]
  );

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const response = await fetchHealthStatus();
      setHealth(response.data);
      setHealthMeta(response.meta);
    } catch (error) {
      setHealthError(error instanceof Error ? error.message : 'Unable to reach backend API.');
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    document.documentElement.classList.toggle('text-[18px]', largeTextMode);
  }, [largeTextMode]);

  useEffect(() => {
    if (farmerProfile.preferredLanguage !== language) {
      setFarmerProfile((prev) => ({ ...prev, preferredLanguage: language }));
    }
  }, [language, farmerProfile.preferredLanguage, setFarmerProfile]);

  const saveFarmerProfile = useCallback(
    async (profile: FarmerProfile): Promise<FarmerProfile> => {
      setProfileSyncing(true);
      setProfileSyncError(null);
      try {
        const { response } = await syncFarmerProfileToBackend(profile);
        const syncedProfile = serverDtoToFarmerProfile(response.data);
        farmerProfileRef.current = syncedProfile;
        setFarmerProfile(syncedProfile);
        setLanguage(syncedProfile.preferredLanguage);
        return syncedProfile;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to synchronize farmer profile with backend.';
        setProfileSyncError(message);
        throw error instanceof Error ? error : new Error(message);
      } finally {
        setProfileSyncing(false);
      }
    },
    [setFarmerProfile, setLanguage]
  );

  const ensureFarmerSynced = useCallback(
    async (options?: { throwOnError?: boolean }): Promise<FarmerProfile | null> => {
      const current = farmerProfileRef.current;
      if (!hasCompletedOnboardingRef.current || !isFarmerProfileComplete(current)) {
        return null;
      }

      if (syncInFlightRef.current) {
        try {
          return await syncInFlightRef.current;
        } catch (error) {
          if (options?.throwOnError) throw error;
          return null;
        }
      }

      const task = (async () => {
        setProfileSyncing(true);
        setProfileSyncError(null);
        try {
          const result = await verifyOrRecoverFarmerProfile(farmerProfileRef.current);
          if (!result) return null;
          const syncedProfile = serverDtoToFarmerProfile(result.response.data);
          farmerProfileRef.current = syncedProfile;
          setFarmerProfile(syncedProfile);
          return syncedProfile;
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : 'Failed to verify farmer profile with backend.';
          setProfileSyncError(message);
          throw error instanceof Error ? error : new Error(message);
        } finally {
          setProfileSyncing(false);
          syncInFlightRef.current = null;
        }
      })();

      syncInFlightRef.current = task;

      try {
        return await task;
      } catch (error) {
        if (options?.throwOnError) throw error;
        return null;
      }
    },
    [setFarmerProfile]
  );

  useEffect(() => {
    if (hasCompletedOnboarding && isFarmerProfileComplete(farmerProfile)) {
      void ensureFarmerSynced();
    }
    // Verify/recover profile once on app mount if onboarding was already completed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updatePreferredLanguage = useCallback(
    async (code: LanguageCode): Promise<void> => {
      setLanguage(code);
      const current = farmerProfileRef.current;
      const updatedLocal: FarmerProfile = { ...current, preferredLanguage: code };
      farmerProfileRef.current = updatedLocal;
      setFarmerProfile(updatedLocal);

      if (hasCompletedOnboardingRef.current && isFarmerProfileComplete(updatedLocal)) {
        await saveFarmerProfile(updatedLocal);
      }
    },
    [saveFarmerProfile, setFarmerProfile, setLanguage]
  );

  const clearFarmerProfile = useCallback(() => {
    const resetProfile: FarmerProfile = {
      ...DEFAULT_FARMER_PROFILE,
      preferredLanguage: language,
    };
    farmerProfileRef.current = resetProfile;
    hasCompletedOnboardingRef.current = false;
    setFarmerProfile(resetProfile);
    setHasCompletedOnboarding(false);
    setRecentRecommendations([]);
    removeLocalStorageKey('rythuvani_voicekrishi_history');
    removeLocalStorageKey('rythuvani_voicekrishi_conv_id');
    setProfileSyncError(null);
  }, [language, setFarmerProfile, setHasCompletedOnboarding, setRecentRecommendations]);

  const isDemoMode = health ? health.demoMode.enabled : true;

  return (
    <AppContext.Provider
      value={{
        health,
        healthMeta,
        healthLoading,
        healthError,
        refreshHealth,
        isDemoMode,
        farmerProfile,
        profileSyncing,
        profileSyncError,
        clearProfileSyncError,
        saveFarmerProfile,
        ensureFarmerSynced,
        updatePreferredLanguage,
        clearFarmerProfile,
        hasCompletedOnboarding,
        setHasCompletedOnboarding,
        largeTextMode,
        setLargeTextMode,
        recentRecommendations,
        addRecommendation,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
