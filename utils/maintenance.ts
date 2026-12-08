import type { MarketData } from '~/data/gomining'
import { electricityUsdPerThDay, minerFeeUsd } from '~/utils/minerFees'

// The wallet and eligible locked tokens must cover 18 days per 1%, up to 20% at 360 days.
// Payment in tokens must be enabled and the virtual wallet must be able to pay the day's fee.
// https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts#discount-for-maintenance-with-gomining
export const TOKEN_DISCOUNT_MAX = 20
const COVERED_DAYS_PER_PERCENT = 18

// The Service button adds 0.3% per consecutive UTC day, up to 3% on day 10.
// https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts#service-discount
const SERVICE_STREAK_MAX = 10

// GoMining's Platinum+ subscription gives the Platinum I benefits while preserving higher VIP benefits.
// https://gomining.com/blog/what-is-the-platinum-subscription
const PLATINUM_I_PERCENT = 2.1

// GoMining publishes these vote thresholds and tier discounts. Its maintenance guide and VIP table
// differ on the first three rates, and the VIP program preserves some older rates for those tiers.
// https://gomining.com/vip
// https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts#vip-discount
// https://docs.gomining.com/en/product/promos/vip-program
export const VIP_LEVELS = [
  { name: 'Bronze I', votes: 0, percent: null },
  { name: 'Bronze II', votes: 50, percent: null },
  { name: 'Silver I', votes: 100, percent: null },
  { name: 'Silver II', votes: 250, percent: 0.9 },
  { name: 'Silver III', votes: 500, percent: 1.2 },
  { name: 'Gold I', votes: 1000, percent: 1.5 },
  { name: 'Gold II', votes: 2000, percent: 1.8 },
  { name: 'Platinum I', votes: 5000, percent: PLATINUM_I_PERCENT },
  { name: 'Platinum II', votes: 10000, percent: 2.4 },
  { name: 'Platinum III', votes: 25000, percent: 2.7 },
  { name: 'Diamond I', votes: 50000, percent: 3 },
  { name: 'Diamond II', votes: 70000, percent: 3.3 },
  { name: 'Diamond III', votes: 90000, percent: 3.6 },
  { name: 'Diamond IV', votes: 120000, percent: 3.9 },
  { name: 'Diamond V', votes: 200000, percent: 4.2 },
  { name: 'Legend I', votes: 500000, percent: 4.5 },
  { name: 'Legend II', votes: 1000000, percent: 4.8 },
  { name: 'Legend III', votes: 2500000, percent: 5.1 },
  { name: 'Legend IV', votes: 4000000, percent: 5.4 },
  { name: 'Legend V', votes: 7500000, percent: 5.7 },
  { name: 'Elite', votes: 10000000, percent: 6 }
]

export type GoMinerAvatar = 'none' | 'human' | 'cryptile' | 'luminar'
export type VipRatesByTier = Partial<Record<string, number | string>>

export const MAX_LOCK_YEARS = 4

export function optionalNumber (value: number | string): number {
  if (value === '') { return 0 }
  // The localized input keeps malformed text as a string so it can be corrected.
  return typeof value === 'number' ? value : NaN
}

// GoMining scales the locked tokens by the fraction of a four-year lock still remaining.
// https://gomining.com/blog/gomining-tokenomics-ama-recap
export function estimateLockVotes (tokens: number, remainingYears: number): number {
  return tokens * (remainingYears / MAX_LOCK_YEARS)
}

export function estimateVip (accountLevel: number, lockVotes: number, avatar: GoMinerAvatar, ratesByTier: VipRatesByTier = {}) {
  // The best qualifying status wins. An account's underlying level can already reflect eligible
  // mining power, referral activity, or other locks. https://docs.gomining.com/en/product/promos/vip-program
  const lockLevel = VIP_LEVELS.reduce((level, tier, index) => lockVotes >= tier.votes ? index : level, 0)
  const baseLevel = Math.max(accountLevel, lockLevel)
  // An active Luminar raises the tier once, up to Elite.
  // https://docs.gomining.com/en/product/miners/collections/gominers-avatars#luminars-1-vip-level
  const level = avatar === 'luminar' ? Math.min(baseLevel + 1, VIP_LEVELS.length - 1) : baseLevel
  const tier = VIP_LEVELS[level]
  // Grandfathered rates are specific to a tier. Use the rate for the resulting tier after perks.
  // https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts#vip-discount
  const discountPercent = tier.percent ?? optionalNumber(ratesByTier[tier.name] ?? '')
  return { tier, lockTier: VIP_LEVELS[lockLevel], luminarApplied: level > baseLevel, discountPercent }
}

interface MaintenanceInputs {
  farmEfficiency: number
  tokenPayment: boolean
  coveredDays: number
  streakDays: number
  vipPercent: number
  miningModePercent: number
  platinumPlus: boolean
  avatar: GoMinerAvatar
}

type FeeRates = Pick<MarketData, 'kwhPriceUsd' | 'serviceUsdPerThDay'>

// Keep USD per TH per day at full precision so small fees and savings scale to a whole miner or period.
export function estimateMaintenance (rates: FeeRates, input: MaintenanceInputs) {
  const { farmEfficiency } = input
  const electricity = electricityUsdPerThDay(rates.kwhPriceUsd, farmEfficiency)
  const service = rates.serviceUsdPerThDay
  // A Cryptile reduces the entire farm's weighted average W/TH by up to 1, with a 20 W/TH floor.
  // https://docs.gomining.com/en/product/miners/collections/gominers-avatars#cryptiles-enhanced-efficiency
  const effectiveEfficiency = input.avatar === 'cryptile' && farmEfficiency > 20
    ? Math.max(20, farmEfficiency - 1)
    : farmEfficiency
  const effectiveElectricity = electricityUsdPerThDay(rates.kwhPriceUsd, effectiveEfficiency)
  // An active Human grants the full Service discount in place of the manual streak.
  // https://docs.gomining.com/en/product/miners/collections/gominers-avatars#humans-automated-service
  const streakDays = input.avatar === 'human' ? SERVICE_STREAK_MAX : Math.min(input.streakDays, SERVICE_STREAK_MAX)
  const discounts = {
    token: input.tokenPayment ? Math.min(TOKEN_DISCOUNT_MAX, Math.floor(input.coveredDays / COVERED_DAYS_PER_PERCENT)) : 0,
    streak: streakDays * 3 / 10,
    vip: input.vipPercent,
    platinumPlus: input.platinumPlus ? Math.max(0, PLATINUM_I_PERCENT - input.vipPercent) : 0,
    // The Mining mode rate varies with veGOMINING votes and Burn & Mint cycles. Use the user's rate.
    // https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts#mining-mode-discount
    miningMode: input.miningModePercent
  }
  // GoMining adds the percentages together and applies the sum to electricity and service.
  // https://gomining.com/en/faq (How are BTC rewards calculated?)
  const sum = Object.values(discounts).reduce((total, percent) => total + percent, 0)
  if (sum > 100 + 1e-9) { return null }
  const discountPercent = Math.min(100, sum)

  return {
    electricity,
    service,
    netElectricity: minerFeeUsd(effectiveElectricity, 1, discountPercent),
    netService: minerFeeUsd(service, 1, discountPercent),
    discountBasis: effectiveElectricity + service,
    discounts,
    effectiveEfficiency,
    cryptileSaving: electricity - effectiveElectricity
  }
}
