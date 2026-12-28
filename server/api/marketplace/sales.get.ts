import { parseSales, SALES_FEED_BODY, SALES_FEED_URL, salesFeed } from '~/utils/marketplaceSales'
import type { MarketplaceSales } from '~/utils/marketplaceSales'

// The latest GoMining Marketplace sales for the marketplace calculator, from GoMining's public payment feed. Read at
// most every 10 minutes per instance and by the CDN, so visitors and crawlers don't each call GoMining.
const CACHE_TTL = 10 * 60 * 1000
const UPSTREAM_TIMEOUT = 5000

let cache: { data: MarketplaceSales, expiresAt: number } | undefined
let inflight: Promise<MarketplaceSales | undefined> | undefined

async function readSales (): Promise<MarketplaceSales | undefined> {
  try {
    const response = await $fetch(SALES_FEED_URL, { method: 'POST', body: SALES_FEED_BODY, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT) })
    const data = salesFeed(parseSales(response), new Date().toISOString())
    cache = { data, expiresAt: Date.now() + CACHE_TTL }
    return data
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('GoMining marketplace sales are unavailable', error)
  }
}

export default defineEventHandler(async (event): Promise<MarketplaceSales> => {
  let data = cache && cache.expiresAt > Date.now() ? cache.data : undefined
  if (!data) {
    inflight = inflight ?? readSales().finally(() => { inflight = undefined })
    data = await inflight
  }
  if (data) {
    setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600')
    return data
  }
  // The last good reading, however old, says when it was read; with none the page says the feed couldn't be read.
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return cache?.data ?? { readAt: null, latest: [], byEfficiency: {} }
})
