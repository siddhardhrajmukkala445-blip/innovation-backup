import type { LanguageCode } from '../types';
import { en } from './en';
import { hi } from './hi';
import { kn } from './kn';
import { ta } from './ta';
import type { TranslationDictionary } from './types';
import { te } from './te';

export const translations: Record<LanguageCode, TranslationDictionary> = {
  en,
  te,
  hi,
  ta,
  kn,
};

export function getTranslations(language: LanguageCode): TranslationDictionary {
  return translations[language] ?? translations.en;
}

export type { TranslationDictionary, ModuleText } from './types';
