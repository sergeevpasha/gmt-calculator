import { waitUntil } from '@vercel/functions'
import { marketSnapshot, normalizeMarket } from '~/data/gomining'
import type { MarketData } from '~/data/gomining'

const CACHE_TTL = 10 * 60 * 1000
const PAGE_MARKET_DEADLINE_MS = 1000

let cache: { data: MarketData, expiresAt: number } | undefined
let inflight: Promise<MarketData | undefined> | undefined

async function refreshMarket (): Promise<MarketData | undefined> {
  try {
    const data = normalizeMarket(await readGoMining(), 'live')
    cache = { data, expiresAt: Date.now() + CACHE_TTL }
    return data
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('GoMining market data is unavailable', error)
  }
}

async function readPageMarket (refresh: Promise<MarketData | undefined>): Promise<MarketData> {
  let saved = marketSnapshot
  const consider = (reading?: MarketData) => {
    if (reading && Date.parse(reading.fetchedAt) >= Date.parse(saved.fetchedAt)) {
      saved = reading
    }
  }
  const readSaved = () => {
    consider(cache?.data)
    return { ...saved, source: 'snapshot' as const }
  }

  // Read storage alongside GoMining, so the deadline can serve the newest reading already available.
  const stored = readStoredMarket().then(consider)
  let timeout: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<MarketData>((resolve) => {
    timeout = setTimeout(() => resolve(readSaved()), PAGE_MARKET_DEADLINE_MS)
  })
  const result = refresh.then(async (data) => {
    if (data) { return data }
    await stored
    return readSaved()
  })
  try {
    return await Promise.race([result, deadline])
  } finally {
    clearTimeout(timeout)
  }
}

export default defineEventHandler(async (event): Promise<MarketData> => {
  let data = cache && cache.expiresAt > Date.now() ? cache.data : undefined
  if (!data) {
    inflight = inflight ?? refreshMarket().finally(() => { inflight = undefined })
    // Server-rendered pages: the upgrade calculator and the homepage. Both call this route through Nitro's
    // local fetch, so register with the outer Vercel invocation before the page can serve saved rates.
    if (['upgrade', 'page'].includes(String(getQuery(event).for))) {
      waitUntil(inflight)
      data = await readPageMarket(inflight)
    } else {
      data = await inflight
    }
  }

  if (data?.source === 'live') {
    setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600')
    return data
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (data) { return data }
  const saved = cache?.data ?? await readStoredMarket() ?? marketSnapshot
  return { ...saved, source: 'snapshot' }
})
