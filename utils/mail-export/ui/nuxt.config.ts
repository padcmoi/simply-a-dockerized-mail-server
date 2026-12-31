// The page of the Simply mail export, built like the manager's: Nuxt, Nuxt UI and
// Tailwind. Every /api request goes to the Python API through server/routes/api,
// which streams it both ways and passes the address of the client.
export default defineNuxtConfig({
  compatibilityDate: "2025-01-01",
  devtools: { enabled: process.env.NODE_ENV === "development" },
  components: [{ path: "~/components", pathPrefix: false }],
  // Every type lives under app/types/** and is fed to the auto-import, as in the manager.
  imports: { dirs: ["types/**"] },
  modules: [
    "@nuxt/ui",
    "@nuxt/eslint",
    "@vueuse/nuxt",
    "@nuxtjs/i18n",
    // Same fix as the manager: vue-router@4.6 dropped the volar subpath Nuxt still
    // pushes into the generated tsconfig, which makes vue-tsc warn on every run.
    (_, nuxt) => {
      nuxt.hook("modules:done", () => {
        nuxt.hook("prepare:types", ({ tsConfig }) => {
          const plugins = tsConfig.vueCompilerOptions?.plugins;
          if (Array.isArray(plugins) && tsConfig.vueCompilerOptions) {
            tsConfig.vueCompilerOptions.plugins = plugins.filter((p) => p !== "vue-router/volar/sfc-route-blocks");
          }
        });
      });
    },
  ],
  i18n: {
    strategy: "no_prefix",
    defaultLocale: "en_GB",
    locales: [
      { code: "en_GB", name: "English", file: "en_GB.ts" },
      { code: "fr_FR", name: "Français", file: "fr_FR.ts" },
    ],
    detectBrowserLanguage: false,
  },
  ssr: true,
  app: { head: { title: "Simply", meta: [{ name: "robots", content: "noindex" }] } },
  css: ["~/assets/css/main.css"],
  icon: {
    serverBundle: "local",
    clientBundle: {
      scan: true,
      includeCustomCollections: true,
      icons: ["circle-flags:gb", "circle-flags:fr"],
    },
  },
  runtimeConfig: {
    apiTarget: process.env.NUXT_API_TARGET ?? "http://mail-export-api:8080",
  },
  nitro: {
    routeRules: {
      "/**": {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
        },
      },
    },
  },
});
