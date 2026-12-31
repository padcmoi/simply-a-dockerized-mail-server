// The manager's language preference: "system" follows the browser, a locale code
// pins the choice. Kept in localStorage, on this device only.
export const LOCALE_PREFERENCE_KEY = "locale_preference";

const LOCALE_FLAG_CODE: Record<string, string> = {
  en_GB: "GB",
  fr_FR: "FR",
};

export function useLocalePreference() {
  // The global i18n off nuxtApp, not useI18n(): the plugin calls this outside a setup.
  const { locale, locales, setLocale } = useNuxtApp().$i18n;

  const preference = useLocalStorage<string>(LOCALE_PREFERENCE_KEY, "system");

  const availableCodes = computed(() => locales.value.map((l) => String(l.code)));

  function flagFor(code: string) {
    return (LOCALE_FLAG_CODE[code] ?? code.slice(-2)).toUpperCase();
  }

  // The browser's ordered languages against the configured locales: the exact
  // code first ("fr-FR" -> "fr_FR"), then the language ("fr" -> "fr_FR").
  function detectBrowserLocale() {
    if (!import.meta.client) return String(locale.value);
    const codes = availableCodes.value;
    const fallback = codes[0] ?? String(locale.value);
    const wanted = navigator.languages?.length ? [...navigator.languages] : [navigator.language];
    for (const language of wanted) {
      const norm = language.replace("-", "_").toLowerCase();
      const exact = codes.find((c) => c.toLowerCase() === norm);
      if (exact) return exact;
      const short = norm.split("_")[0];
      const byLanguage = codes.find((c) => c.toLowerCase().split("_")[0] === short);
      if (byLanguage) return byLanguage;
    }
    return fallback;
  }

  const detected = computed(() => detectBrowserLocale());
  const resolved = computed(() =>
    preference.value === "system" || !availableCodes.value.includes(preference.value) ? detected.value : preference.value
  );

  const options = computed<LocaleOption[]>(() => [
    { value: "system", flag: flagFor(detected.value), name: null },
    ...locales.value.map((l) => ({ value: String(l.code), flag: flagFor(String(l.code)), name: l.name ?? String(l.code) })),
  ]);

  async function apply() {
    const target = locales.value.find((l) => l.code === resolved.value);
    if (target && locale.value !== target.code) await setLocale(target.code);
  }

  async function setPreference(value: string) {
    preference.value = value;
    await apply();
  }

  return { preference, resolved, detected, options, flagFor, apply, setPreference };
}
