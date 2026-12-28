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

export interface MarketplaceSales {
  // When gmt.guru read the feed, null when it couldn't.
  readAt: string | null
  // Newest first.
  sales: MarketplaceSale[]
}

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

export interface SalesSummary {
  // Sales at the miner's W/TH, rounded to whole W/TH as GoMining's price lists are.
  count: number
  // Their median price per TH in USD at `btcPriceUsd`, and its difference from GoMining's price per TH.
  medianPerThUsd: number | null
  difference: number | null
}

// The feed's sales at `efficiency` W/TH, against GoMining's price per TH for that efficiency.
export function salesSummary (sales: MarketplaceSale[], efficiency: number, btcPriceUsd: number, goMiningPerThUsd: number): SalesSummary {
  const matching = sales.filter(sale => Math.round(sale.efficiency) === efficiency)
  const perTh = matching.map(sale => sale.sat / SATS_PER_BTC * btcPriceUsd / sale.power)
  const medianPerThUsd = median(perTh)
  return {
    count: matching.length,
    medianPerThUsd,
    difference: medianPerThUsd !== null && goMiningPerThUsd > 0 ? medianPerThUsd / goMiningPerThUsd - 1 : null
  }
}
