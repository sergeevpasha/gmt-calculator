import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { isRecord } from '~/utils/isRecord'

// GoMining's public feed of payments (POST api.gomining.com/api/marketplace-statistic-payment/index, no sign-in),
// filtered to marketplace sales: each sale's time, price and the miner's TH and W/TH. Every sale since November 24,
// 2026 is paid in BTC. The feed also carries user ids and wallet addresses, which are dropped here and never leave
// the server.
const SATS_PER_BTC = 100000000

export const SALES_FEED_URL = 'https://api.gomining.com/api/marketplace-statistic-payment/index'
export const SALES_FEED_BODY = { filters: { type: 'nft-marketplace-payment' }, pagination: { skip: 0, limit: 200 } }

export interface MarketplaceSale {
  at: string
  sat: number
  power: number
  efficiency: number
}

export interface EfficiencySales {
  // Sales at this whole W/TH among the feed's, and their median price per TH in sat (the BTC rate converts it).
  count: number
  medianSatPerTh: number
}

export interface MarketplaceSales {
  // When gmt.guru read the feed, null when it couldn't.
  readAt: string | null
  // The latest sales, newest first.
  latest: MarketplaceSale[]
  // Every sale the feed returned, by W/TH rounded to whole W/TH as GoMining's price lists are. Sent instead of all
  // the sales so the page carries a few hundred bytes, not every sale.
  byEfficiency: Record<string, EfficiencySales>
}

// How many of the latest sales the page lists.
export const LATEST_SALES = 10

const positive = (value: unknown) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number > 0 ? number : null
}

// The BTC sales of BTC miners in a feed response, newest first. Anything else (AI miners, avatars, a payment in
// another currency or an entry missing its miner) is left out rather than guessed.
export function parseSales (response: unknown): MarketplaceSale[] {
  const data = isRecord(response) ? response.data : undefined
  const array = isRecord(data) && Array.isArray(data.array) ? data.array : []
  const sales: MarketplaceSale[] = []
  for (const entry of array) {
    if (!isRecord(entry) || entry.type !== 'nft-marketplace-payment' || entry.currency !== 'BTC') { continue }
    const nft = Array.isArray(entry.data) ? entry.data[0] : undefined
    if (!isRecord(nft) || !isRecord(nft.nftType) || nft.nftType.name !== 'miner') { continue }
    const btc = positive(entry.value)
    const power = positive(nft.nftPower)
    const efficiency = positive(nft.nftEnergyEfficiency)
    const at = typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt)) ? entry.createdAt : null
    if (btc === null || power === null || efficiency === null || at === null) { continue }
    sales.push({ at, sat: Math.round(btc * SATS_PER_BTC), power, efficiency })
  }
  return sales.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

// The median of a list of numbers, null when it is empty.
export function median (values: number[]) {
  if (!values.length) { return null }
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

// The feed's sales by whole W/TH: how many, and their median price per TH in sat.
export function salesByEfficiency (sales: MarketplaceSale[]): Record<string, EfficiencySales> {
  const groups = new Map<number, number[]>()
  for (const sale of sales) {
    const level = Math.round(sale.efficiency)
    groups.set(level, [...(groups.get(level) ?? []), sale.sat / sale.power])
  }
  return Object.fromEntries([...groups].sort(([a], [b]) => a - b).map(([level, perTh]) => [String(level), { count: perTh.length, medianSatPerTh: Math.round(median(perTh) ?? 0) }]))
}

// What the page sends: the latest sales and the rest by W/TH.
export function salesFeed (sales: MarketplaceSale[], readAt: string): MarketplaceSales {
  return { readAt, latest: sales.slice(0, LATEST_SALES), byEfficiency: salesByEfficiency(sales) }
}

export interface SalesSummary {
  count: number
  // The median price per TH of the sales at the miner's W/TH, USD at `btcPriceUsd`, and its difference from
  // GoMining's price per TH.
  medianPerThUsd: number | null
  difference: number | null
}

// The feed's sales at `efficiency` W/TH, against GoMining's price per TH for that efficiency.
export function salesSummary (byEfficiency: Record<string, EfficiencySales>, efficiency: number, btcPriceUsd: number, goMiningPerThUsd: number): SalesSummary {
  const group = byEfficiency[String(efficiency)]
  if (!group?.count) { return { count: 0, medianPerThUsd: null, difference: null } }
  const medianPerThUsd = group.medianSatPerTh / SATS_PER_BTC * btcPriceUsd
  return { count: group.count, medianPerThUsd, difference: goMiningPerThUsd > 0 ? medianPerThUsd / goMiningPerThUsd - 1 : null }
}

// A sale's price per TH against GoMining's price per TH for the same TH at the sale's whole W/TH. gmt.guru has a
// GoMining price only from 12 to 20 W/TH (EFFICIENCY_RANGE), so a sale outside it has no comparison (null) rather
// than one against the nearest end of the range.
export function saleDifference (sale: MarketplaceSale, btcPriceUsd: number, goMiningPrice: (power: number, efficiency: number) => number) {
  const level = Math.round(sale.efficiency)
  if (level < EFFICIENCY_RANGE.min || level > EFFICIENCY_RANGE.max) { return null }
  const goMiningPerThUsd = goMiningPrice(sale.power, level) / sale.power
  if (!(goMiningPerThUsd > 0)) { return null }
  return sale.sat / SATS_PER_BTC * btcPriceUsd / sale.power / goMiningPerThUsd - 1
}

// The page's CDN cache: an hour when it has the payouts and a reading of the sales feed, else a minute, so a page
// built while the store or the feed couldn't be read is rebuilt within a minute instead of an hour.
export function marketplaceCacheControl (hasPayouts: boolean, salesReadAt: string | null | undefined) {
  return hasPayouts && salesReadAt ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL
}
