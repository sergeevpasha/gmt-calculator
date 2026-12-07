import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'

// The daily payout series recorded by /api/cron/refresh-market. It changes once a day, so the CDN serves
// it for an hour rather than every visitor and crawler reading the store.
export default defineEventHandler(async (event) => {
  const points = await readMarketHistory()
  setResponseHeader(event, 'Cache-Control', points.length ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
  return { points }
})
