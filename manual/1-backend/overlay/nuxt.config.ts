export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css', '~/assets/css/auth.css'],

  // The Amplify adapter builds the server for Amplify hosting.
  nitro: { preset: '@aws-amplifygen3/adapter-nuxt/nitro.config' },

  // Amplify sets these on every deploy, and `aws amplifygen3 local run` sets them
  // for the dev server. Neither is a secret, so the browser can have them.
  runtimeConfig: {
    public: {
      amplifyBackendUrl: process.env.AMPLIFY_BACKEND_URL ?? '',
      amplifyBackendPublishableKey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Whisker Notes',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'A notebook for everything your cats get up to.' },
        { name: 'color-scheme', content: 'light dark' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
})
