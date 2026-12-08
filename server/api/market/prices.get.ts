import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'

// Catalog prices and their daily history come from the same readings the cron stores.
export default defineEventHandler(async (event) => {
  const [stored, history] = await Promise.all([readStoredMarket(), readPriceHistory()])
  const market = stored ?? marketSnapshot
  const source = stored ? 'daily' : 'snapshot'
  setResponseHeader(event, 'Cache-Control', stored && history ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
  return { ...marketPricePoint(market), ladders: market.ladders, source, history }
})
