export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],

  // The Amplify adapter builds the server for Amplify hosting.
  nitro: { preset: '@aws-amplifygen3/adapter-nuxt/nitro.config' },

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
