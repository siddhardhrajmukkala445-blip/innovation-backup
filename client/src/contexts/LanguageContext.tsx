import { createContext, useMemo, type ReactNode } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { getTranslations, type TranslationDictionary } from '../i18n';
import type { LanguageCode } from '../types';

export interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: TranslationDictionary;
}

export const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguage] = useLocalStorage<LanguageCode>('rythuvani_lang', 'en');

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: getTranslations(language),
    }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
