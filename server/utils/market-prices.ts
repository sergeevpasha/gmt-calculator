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

// There is a single scheduled writer. Rekey by UTC catalog day to make retries idempotent.
const PRICE_HISTORY_KEY = 'price-history'
const priceStore = () => useStorage<Record<string, PricePoint>>('market')

export async function recordMarketPrices (market: MarketData) {
  const point = marketPricePoint(market)
  const store = priceStore()
  const history = await store.getItem(PRICE_HISTORY_KEY) ?? {}
  await store.setItem(PRICE_HISTORY_KEY, { ...history, [point.date]: point })
}

export async function readPriceHistory (): Promise<PricePoint[] | undefined> {
  try {
    const points = Object.values(await priceStore().getItem(PRICE_HISTORY_KEY) ?? {})
    return points.sort((a, b) => a.date.localeCompare(b.date))
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Market price history is unreadable', error)
    return undefined
  }
}
