import { estimatePaybackDays } from '~/composables/useInvest'
import type { HistoryPoint, MarketData } from '~/data/gomining'
import { checkedDay } from '~/utils/protectionCheck'
import type { CheckedDay } from '~/utils/protectionCheck'
import type { SavedMiner } from '~/utils/savedMiner'
import { satToUsd } from '~/utils/withdrawal'

// What selling a GoMining miner on its Marketplace brings, and whether a listing beats GoMining's own price: the
// marketplace calculator. What the miner receives a day goes through the reward protection page's checkedDay, so
// through the homepage calculator's margin (minerDay) and GoMining's reward protection: a protected miner receives
// nothing.
//
// The seller pays GoMining's 5% commission. The app's config sets nftMarketplaceOrderFee to 0.05, its listing price
// breakdown says "Charged on the price your miner sells for. Deducted from the amount you receive", and its listing
// code sets the buyer's price to the listed price and the seller's to the price × (1 − fee), floored to whole sat
// for a BTC listing. An older string, "There is a {{value}} service charge on top of the price — it will be paid by
// the new buyer", is left in the app's strings with no code using it.
const SATS_PER_BTC = 100000000

// The commission in whole percent, so sat amounts stay exact integer arithmetic.
export const MARKETPLACE_FEE_PERCENT = 5
export const MARKETPLACE_FEE = MARKETPLACE_FEE_PERCENT / 100

// GoMining's step-down auction drops the price every 1, 4 or 24 hours (Step-Down Auction docs).
export const AUCTION_INTERVALS = [1, 4, 24]

// A schedule longer than this is a typo, not a listing, and would fill the page with rows.
export const MAX_AUCTION_DROPS = 500

// Listings show their price in sat with the USD beside it, so the visitor types either. The defaults are the card's
// worked example: a $150 listing, and an auction from $200 dropping $5 every 4 hours to $150.
export type PriceUnit = 'usd' | 'sat'
export const MARKETPLACE_DEFAULTS = { unit: 'usd' as PriceUnit, price: 150, start: 200, drop: 5, interval: 4, final: 150 }

export function usdToSat (usd: number, btcPriceUsd: number) {
  return usd / btcPriceUsd * SATS_PER_BTC
}

// A price in the visitor's unit, in USD at the record's BTC rate.
export function priceInUsd (value: number, unit: PriceUnit, btcPriceUsd: number) {
  return unit === 'sat' ? satToUsd(value, btcPriceUsd) : value
}

// A value typed in one unit, in the other at the record's BTC rate: whole sat, or cents.
export function convertPrice (value: number, from: PriceUnit, btcPriceUsd: number) {
  return from === 'usd' ? Math.round(usdToSat(value, btcPriceUsd)) : Math.round(satToUsd(value, btcPriceUsd) * 100) / 100
}

// What the seller receives for a sale at `price`: the price less the 5% commission. In sat GoMining floors it to whole
// sat (priceWithoutFeeSat), which integer arithmetic does exactly.
export function sellerReceives (price: number, unit: PriceUnit = 'usd') {
  return unit === 'sat' ? Math.floor(price * (100 - MARKETPLACE_FEE_PERCENT) / 100) : price * (1 - MARKETPLACE_FEE)
}

// How many days of the miner's rewards an amount equals: amount ÷ received a day. null when the miner receives
// nothing at this payout.
export function rewardDays (amount: number, perDay: number) {
  return perDay > 0 ? amount / perDay : null
}

// A price against GoMining's for the same miner, as a fraction: price ÷ GoMining's − 1, negative below it.
export function priceDifference (price: number, reference: number) {
  return reference > 0 ? price / reference - 1 : null
}

export interface MarketplacePlan {
  day: CheckedDay
  // What the miner receives a day under reward protection, USD and sat.
  perDayUsd: number
  perDaySat: number
  // GoMining's price for the miner (the homepage's Miner price) and per TH, USD.
  goMiningUsd: number
  goMiningPerThUsd: number
  // The listing, USD at the record's BTC rate and sat.
  priceUsd: number
  priceSat: number
  sale: {
    // What the seller receives after the commission, and the commission, USD and sat.
    receivedUsd: number
    receivedSat: number
    feeUsd: number
    // The days of the miner's rewards the received amount and the full price equal, null when it receives nothing.
    rewardDays: number | null
    fullPriceDays: number | null
  }
  buy: {
    perThUsd: number
    // price ÷ GoMining's − 1.
    difference: number | null
    // Payback at the listed price and at GoMining's, null when the miner receives nothing at this payout.
    paybackDays: number | null
    goMiningPaybackDays: number | null
  }
}

// The listing for the miner at the latest recorded payout. `points` is the stored series, oldest first; undefined
// when it is empty. `goMiningUsd` is minerPrice(power, efficiency) from the homepage's model.
export function marketplacePlan (points: HistoryPoint[], miner: SavedMiner, market: MarketData, price: { value: number, unit: PriceUnit }, goMiningUsd: number): MarketplacePlan | undefined {
  const point = points.at(-1)
  if (!point) { return undefined }
  const day = checkedDay(point, miner, market)
  const rate = point.btcPriceUsd
  const perDayUsd = day.receivedUsd
  const priceUsd = priceInUsd(price.value, price.unit, rate)
  const priceSat = price.unit === 'sat' ? price.value : usdToSat(price.value, rate)
  const received = sellerReceives(price.value, price.unit)
  const receivedUsd = priceInUsd(received, price.unit, rate)
  return {
    day,
    perDayUsd,
    perDaySat: day.receivedSat,
    goMiningUsd,
    goMiningPerThUsd: goMiningUsd / miner.power,
    priceUsd,
    priceSat,
    sale: {
      receivedUsd,
      receivedSat: price.unit === 'sat' ? received : usdToSat(receivedUsd, rate),
      feeUsd: priceUsd - receivedUsd,
      rewardDays: rewardDays(receivedUsd, perDayUsd),
      fullPriceDays: rewardDays(priceUsd, perDayUsd)
    },
    buy: {
      perThUsd: priceUsd / miner.power,
      difference: priceDifference(priceUsd, goMiningUsd),
      paybackDays: estimatePaybackDays(priceUsd, perDayUsd),
      goMiningPaybackDays: estimatePaybackDays(goMiningUsd, perDayUsd)
    }
  }
}

export interface Auction {
  start: number
  drop: number
  interval: number
  final: number
}

export interface AuctionStep {
  // Drop 0 is the starting price.
  drop: number
  hours: number
  price: number
  // What the seller receives at that price.
  received: number
}

export interface AuctionPlan {
  steps: AuctionStep[]
  // The drops to the final price and the hours they take: ceil((start − final) ÷ drop) × interval.
  drops: number
  hours: number
  // The first step whose price is below GoMining's for the miner, null when none is.
  firstBelow: AuctionStep | null
}

// Whole drops from `start` to `final`. Decimal prices (0.003 BTC, $0.10) carry binary rounding, so a quotient within
// a billionth of a whole number is that number.
function dropCount (start: number, drop: number, final: number) {
  const exact = (start - final) / drop
  const whole = Math.round(exact)
  return Math.abs(exact - whole) < 1e-9 ? whole : Math.ceil(exact)
}

// The price after drop k is max(final, start − k × drop), k × interval hours after listing. `reference` is GoMining's
// price for the miner in the auction's unit.
export function auctionPlan (auction: Auction, reference: number, unit: PriceUnit = 'usd'): AuctionPlan {
  const { start, drop, interval, final } = auction
  const drops = dropCount(start, drop, final)
  const steps = Array.from({ length: drops + 1 }, (_, k) => {
    // Rounded to the cent or the sat, so $200 − 3 × $5 reads $185.00 and not $184.99999999999997.
    const raw = Math.max(final, start - k * drop)
    const price = unit === 'sat' ? Math.round(raw) : Math.round(raw * 1e8) / 1e8
    return { drop: k, hours: k * interval, price, received: sellerReceives(price, unit) }
  })
  return { steps, drops, hours: drops * interval, firstBelow: steps.find(step => step.price < reference) ?? null }
}

// The auction fields as numbers, or null while they can't be calculated: a starting price above the final price, a
// drop no bigger than the starting price, one of GoMining's intervals and at most MAX_AUCTION_DROPS drops. In sat the
// prices are whole sat, as GoMining's listings are.
export function readAuction (start: number | string, drop: number | string, interval: number, final: number | string, unit: PriceUnit = 'usd'): Auction | null {
  const values = [start, drop, final]
  if (values.some(value => typeof value !== 'number' || !Number.isFinite(value) || value < 0)) { return null }
  const [startPrice, dropSize, finalPrice] = values as number[]
  if (unit === 'sat' && values.some(value => !Number.isInteger(value))) { return null }
  if (!(dropSize > 0) || dropSize > startPrice || !(finalPrice > 0) || finalPrice >= startPrice) { return null }
  if (!AUCTION_INTERVALS.includes(interval)) { return null }
  if (dropCount(startPrice, dropSize, finalPrice) > MAX_AUCTION_DROPS) { return null }
  return { start: startPrice, drop: dropSize, interval, final: finalPrice }
}

// The listing price as a number above zero, or null; whole sat in sat.
export function readPrice (value: number | string, unit: PriceUnit) {
  if (typeof value !== 'number' || !Number.isFinite(value) || !(value > 0)) { return null }
  if (unit === 'sat' && !Number.isInteger(value)) { return null }
  return value
}
