// The saved language applied once the app is mounted, after hydration, as in the manager.
export default defineNuxtPlugin((nuxtApp) => {
  const { apply } = useLocalePreference();
  nuxtApp.hook("app:mounted", () => {
    void apply();
  });
});
