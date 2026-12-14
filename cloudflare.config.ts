import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'yunjing-weather',
    compatibilityDate: '2026-12-13',
    domains: ['yunjing-weather.aicoding101.app'],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
})
