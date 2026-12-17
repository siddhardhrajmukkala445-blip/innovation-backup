import { Languages } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import { useLanguage } from '../../hooks/useLanguage';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../types';

export function LanguageSelector() {
  const { language, t } = useLanguage();
  const { updatePreferredLanguage } = useApp();

  return (
    <label className="inline-flex min-h-[40px] max-w-[148px] items-center gap-1.5 rounded-xl border border-agri-300 bg-white px-2.5 py-1.5 text-sm text-agri-950 shadow-sm sm:max-w-none sm:gap-2">
      <Languages className="h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
      <span className="sr-only">{t.nav.language}</span>
      <select
        value={language}
        onChange={(e) => {
          void updatePreferredLanguage(e.target.value as LanguageCode).catch(() => {
            // Sync error is surfaced by AppContext profileSyncError banner
          });
        }}
        aria-label={t.nav.language}
        className="w-full min-w-0 truncate bg-white text-xs font-semibold text-agri-950 focus:outline-none sm:text-sm"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code} className="bg-white text-agri-950">
            {lang.nativeName} ({lang.code.toUpperCase()})
          </option>
        ))}
      </select>
    </label>
  );
}
