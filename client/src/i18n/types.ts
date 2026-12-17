import type { ModuleId } from '../types';

export interface ModuleText {
  name: string;
  tagline: string;
  description: string;
}

export interface TranslationDictionary {
  brand: {
    name: string;
    teluguName: string;
    tagline: string;
    footerNote: string;
  };
  nav: {
    home: string;
    dashboard: string;
    voice: string;
    weather: string;
    market: string;
    schemes: string;
    profile: string;
    language: string;
    onboarding: string;
    backToDashboard: string;
  };
  status: {
    demoMode: string;
    liveMode: string;
    checkingBackend: string;
    backendUnavailable: string;
    liveReady: string;
    sampleDataBadge: string;
    notConnectedBadge: string;
  };
  common: {
    continue: string;
    save: string;
    saved: string;
    edit: string;
    back: string;
    next: string;
    retry: string;
    submit: string;
    reset: string;
    loading: string;
    selectOption: string;
    requiredField: string;
    openModule: string;
    viewAll: string;
    noDataYet: string;
  };
  landing: {
    heroBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    startOnboarding: string;
    chooseLanguage: string;
    openDashboard: string;
    modulesHeading: string;
    modulesSubheading: string;
    trustHeading: string;
    trustPoints: string[];
  };
  languagePage: {
    title: string;
    subtitle: string;
    selectedLabel: string;
    continueToOnboarding: string;
    continueToDashboard: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    stepOf: string;
    noOtpNote: string;
    completeButton: string;
    skipToDashboard: string;
    stepTitles: [string, string, string];
  };
  profileForm: {
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    villageLabel: string;
    villagePlaceholder: string;
    districtLabel: string;
    districtPlaceholder: string;
    stateLabel: string;
    statePlaceholder: string;
    landAreaLabel: string;
    landAreaPlaceholder: string;
    mainCropLabel: string;
    mainCropPlaceholder: string;
    soilTypeLabel: string;
    irrigationMethodLabel: string;
    preferredLanguageLabel: string;
    saveProfile: string;
    profileSavedNotice: string;
  };
  dashboard: {
    welcomePrefix: string;
    guestFarmer: string;
    profileSummaryTitle: string;
    editProfile: string;
    completeProfilePrompt: string;
    voiceCardTitle: string;
    voiceCardSubtitle: string;
    tapToSpeak: string;
    servicesHeading: string;
    weatherOverviewTitle: string;
    cropStatusTitle: string;
    irrigationInfoTitle: string;
    marketInfoTitle: string;
    recentRecommendationsTitle: string;
    recentEmptyTitle: string;
    recentEmptyDesc: string;
    acresUnit: string;
  };
  modules: Record<ModuleId, ModuleText>;
  settingsPage: {
    title: string;
    subtitle: string;
    languageSectionTitle: string;
    accessibilityTitle: string;
    largeTextLabel: string;
    largeTextDesc: string;
    systemStatusTitle: string;
    refreshStatus: string;
    resetProfileLabel: string;
    resetProfileDesc: string;
    resetButton: string;
  };
  guardrails: {
    aiNotConnected: string;
    noFakeAiNote: string;
    chemicalSafetyNote: string;
    schemeEligibilityNote: string;
    samplePreviewNote: string;
  };
}
