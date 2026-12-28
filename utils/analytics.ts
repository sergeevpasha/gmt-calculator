// GA4 events wait here until plugins/analytics.client.ts has started analytics. nuxt-gtag only injects
// gtag.js while `window.dataLayer` holds nothing but its own `js` and `config` entries, so an event queued
// before consent would keep gtag.js from loading at all, and GA4 would get neither that event nor the
// visit's page_view. Browser only: nothing calls these on the server.
let started = false
let waiting: Array<() => void> = []

// Runs `callback` once analytics has started: at once if it already has, otherwise right after it starts.
export function afterAnalyticsStart (callback: () => void) {
  if (started) {
    callback()
    return
  }
  waiting.push(callback)
}

// Called by the analytics plugin once gtag.js has been granted consent and its script is on its way.
export function analyticsStarted () {
  started = true
  const queued = waiting
  waiting = []
  for (const callback of queued) { callback() }
}
