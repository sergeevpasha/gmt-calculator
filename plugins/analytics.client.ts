import { analyticsStarted } from '~/utils/analytics'

// Start Google Analytics once the page is ready and the browser is idle.
export default defineNuxtPlugin((nuxtApp) => {
  onNuxtReady(() => {
    nuxtApp.runWithContext(() => useGtag().grantConsent())
    analyticsStarted()
  })
})
