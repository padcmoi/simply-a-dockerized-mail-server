// The form as the browser remembers it between visits, never the password.
export function useSavedForm() {
  return useLocalStorage<SavedForm>(
    "simply-mail-export",
    { preset: "gmail", host: "", port: undefined, security: "tls", insecure: false, user: "", known: null },
    { initOnMounted: true, mergeDefaults: true }
  );
}
