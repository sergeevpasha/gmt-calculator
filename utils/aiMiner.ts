import { estimatePaybackDays } from '~/composables/useInvest'

// What a GoMining AI miner earns under a compute deal, computed the way GoMining's app computes the deal
// card and the AI Miner User Agreement (clause 6.2) describes the fee:
//   payout       = the buyer's rate per TF per day × TF
//   electricity  = TF × energy factor (W per TF) × 24 h ÷ 1,000 × the deal's energy rate per kWh
//   service      = the deal's service rate per TF per day × TF
//   maintenance  = (electricity + service) × (1 − maintenance discount)
//   net          = payout − maintenance, never below zero
// Annual ROI is GoMining's own definition: the daily payout after maintenance × 365 ÷ the purchase price × 100.
// https://docs.gomining.com/en/product/miners/ai-miners
// https://storage.googleapis.com/gmt-public-prod/legal/AI_Miner_User_Agreement.pdf
//
// The miner's price and energy factor come from GoMining's public catalog. The rate, both fee rates, the
// discount and the term are set per deal and shown only inside the signed-in app, so the visitor enters them.

export const DAYS_PER_MONTH = 30
export const DAYS_PER_YEAR = 365
// A deal's term is shown in months; twelve of them are GoMining's 365-day year.
export const TERM_DAYS_PER_MONTH = DAYS_PER_YEAR / 12

export interface AiMiner {
  power: number
  priceUsd: number
  wattsPerTf: number
}

export interface AiMinerDeal {
  // USD per TF per day, as the deal's Rate line converts it.
  rateUsdPerTfDay: number
  // USD per kWh, the deal's energy rate (C1).
  energyRateUsdPerKwh: number
  // USD per TF per day, the deal's service component (C2).
  serviceUsdPerTfDay: number
  // 0 to 100.
  discountPercent: number
  // Length of the deal in months, if known.
  termMonths?: number
}

export interface AiMinerEstimate {
  payout: number
  electricity: number
  service: number
  discount: number
  maintenance: number
  // Per day, in USD.
  net: number
  annualRoiPercent: number
  paybackDays: number | null
  term: { days: number, net: number, priceShare: number } | null
}

const isAmount = (value: number) => Number.isFinite(value) && value >= 0

export function isValidMiner ({ power, priceUsd, wattsPerTf }: AiMiner) {
  return Number.isFinite(power) && power > 0 && Number.isFinite(priceUsd) && priceUsd > 0 && isAmount(wattsPerTf)
}

export function isValidDeal ({ rateUsdPerTfDay, energyRateUsdPerKwh, serviceUsdPerTfDay, discountPercent, termMonths }: AiMinerDeal) {
  return isAmount(rateUsdPerTfDay) && isAmount(energyRateUsdPerKwh) && isAmount(serviceUsdPerTfDay) &&
    isAmount(discountPercent) && discountPercent <= 100 &&
    (termMonths === undefined || (Number.isFinite(termMonths) && termMonths > 0))
}

export function estimateAiMiner (miner: AiMiner, deal: AiMinerDeal): AiMinerEstimate | null {
  if (!isValidMiner(miner) || !isValidDeal(deal)) { return null }
  const { power, priceUsd, wattsPerTf } = miner
  const payout = deal.rateUsdPerTfDay * power
  const electricity = deal.energyRateUsdPerKwh * wattsPerTf * 24 / 1000 * power
  const service = deal.serviceUsdPerTfDay * power
  const maintenance = (electricity + service) * (1 - deal.discountPercent / 100)
  const net = Math.max(0, payout - maintenance)
  const termDays = deal.termMonths === undefined ? null : deal.termMonths * TERM_DAYS_PER_MONTH
  return {
    payout,
    electricity,
    service,
    discount: electricity + service - maintenance,
    maintenance,
    net,
    annualRoiPercent: net * DAYS_PER_YEAR / priceUsd * 100,
    paybackDays: estimatePaybackDays(priceUsd, net),
    term: termDays === null ? null : { days: termDays, net: net * termDays, priceShare: net * termDays / priceUsd }
  }
}

// Without a deal an AI miner brings AI credits instead of USDC: GoMining's rate per TF per day, after maintenance, and
// the day it was read. The final amount depends on the miner's maintenance discounts, by an amount GoMining doesn't
// publish, and the rate may change. Credits have no monetary value, so they stay out of the payout, ROI and payback.
// https://docs.gomining.com/en/product/miners/ai-credits
export const AI_CREDIT_RATE = { creditsPerTfDay: 16.484, read: '2026-12-31' }

// AI credits a day for a miner of `power` TF without a deal, or null for a power that isn't above zero.
export function aiCreditsPerDay (power: number, creditsPerTfDay = AI_CREDIT_RATE.creditsPerTfDay) {
  return Number.isFinite(power) && power > 0 ? power * creditsPerTfDay : null
}

// The net payout per TF per day that pays the price back in `days`: what a deal has to leave after maintenance.
export function netPerTfDayToPayBack ({ power, priceUsd }: Pick<AiMiner, 'power' | 'priceUsd'>, days = DAYS_PER_YEAR) {
  return priceUsd / power / days
}
