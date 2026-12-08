import type { VercelKV } from '@vercel/kv'
import { useInvest } from '~/composables/useInvest'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import type { MarketData } from '~/data/gomining'
import { efficiencyLevels } from '~/utils/rewards'

interface PricePoint {
  date: string
  pricesUsdPerTh: Record<number, number>
}

const levels = efficiencyLevels(EFFICIENCY_RANGE)

export function marketPricePoint (market: MarketData): PricePoint {
  const { minerPrice } = useInvest(() => market)
  return {
    date: market.fetchedAt.slice(0, 10),
    pricesUsdPerTh: Object.fromEntries(levels.map(efficiency => [efficiency, minerPrice(1, efficiency)]))
  }
}

// A Redis hash keeps one field per UTC catalog date. HSET replaces that day on a retry
// and keeps concurrent writes on different dates independent.
const PRICE_HISTORY_KEY = 'market:price-history'
const localHistory = new Map<string, PricePoint>()
let priceRedis: Pick<VercelKV, 'hset' | 'hgetall'> | undefined

export function setPriceHistoryRedis (redis: NonNullable<typeof priceRedis>) {
  priceRedis = redis
}

export async function recordMarketPrices (market: MarketData) {
  const point = marketPricePoint(market)
  if (priceRedis) {
    await priceRedis.hset(PRICE_HISTORY_KEY, { [point.date]: point })
  } else {
    localHistory.set(point.date, point)
  }
}

export async function readPriceHistory (): Promise<PricePoint[] | undefined> {
  try {
    const points = priceRedis
      ? Object.values(await priceRedis.hgetall<Record<string, PricePoint>>(PRICE_HISTORY_KEY) ?? {})
      : [...localHistory.values()]
    return points.sort((a, b) => a.date.localeCompare(b.date))
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Market price history is unreadable', error)
    return undefined
  }
}
