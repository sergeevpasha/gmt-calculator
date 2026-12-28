import { estimatePaybackDays } from '~/composables/useInvest'
import { electricityUsdPerThDay, minerFeeUsd } from '~/utils/minerFees'
import { receivedUsd } from '~/utils/rewardProtection'

// A GoMining miner subscription, projected month by month.
//
// GoMining's docs set the bonus for consecutive payments: none on the 1st, +2% TH on the 2nd, +4% on the 3rd,
// +6% on the 4th and +8% from the 5th onward. Cancelling resets it to 0%; a failed card payment keeps it.
// https://docs.gomining.com/en/product/miners/miner-subscriptions
//
// GoMining's app projects a plan the same way (app.gomining.com, SubscriptionPlanService.createMonthlyPowerUpgrade):
// each month the plan's price is spent as a power upgrade on the miner, and the TH it buys is multiplied by
// 1 + the bonus. The plan's price and the power upgrade price per TH are shown only in the signed-in app, so the
// visitor enters the plan's monthly price and the TH its 1st payment adds, which has no bonus. Their ratio is
// the power upgrade price per TH at the miner's tier. GoMining lowers that price at higher power tiers it does
// not publish, so the projection keeps the 1st payment's TH for every payment.

export const SUBSCRIPTION_BONUS_PERCENTS = [0, 2, 4, 6, 8] as const
export const SUBSCRIPTION_DAYS_PER_MONTH = 30
export const MAX_MONTHS = 60
// GoMining's eligibility rules: below 1000 TH and above 12 W/TH.
export const ELIGIBLE_POWER_BELOW = 1000
export const ELIGIBLE_EFFICIENCY_ABOVE = 12

// The bonus for the `payment`-th consecutive payment, counted from 1.
export function bonusPercent (payment: number) {
  return SUBSCRIPTION_BONUS_PERCENTS[Math.min(payment, SUBSCRIPTION_BONUS_PERCENTS.length) - 1]
}

export interface SubscriptionInputs {
  // The miner before the 1st payment; 0 for a subscription that creates a new miner.
  power: number
  // W/TH.
  efficiency: number
  // The plan's monthly price, USD.
  priceUsd: number
  // TH the 1st payment adds, before any bonus.
  firstPaymentTh: number
  // Number of monthly payments, 1 to MAX_MONTHS.
  months: number
  // 0 to 100, off electricity and service.
  discountPercent: number
  // The price per TH of a one-time power upgrade, USD. Defaults to the plan's price per TH.
  upgradePricePerTh?: number
}

export interface SubscriptionRates {
  // GoMining's payout, USD per TH per day.
  rewardUsdPerThDay: number
  kwhPriceUsd: number
  serviceUsdPerThDay: number
}

export interface SubscriptionMonth {
  month: number
  bonusPercent: number
  addedTh: number
  // TH added by the subscription so far.
  subscribedTh: number
  // The miner's TH after this month's payment.
  minerTh: number
  paidUsd: number
  // What the whole miner earns this month after maintenance.
  minerNetUsd: number
  // What the subscribed TH have earned after maintenance by the end of this month.
  subscribedNetUsd: number
}

export interface SubscriptionPlanResult {
  th: number
  // Net reward the added TH earn by the end of the period.
  netUsd: number
  // Days from the 1st payment until the added TH have earned back everything paid in the period, or null.
  paybackDays: number | null
}

export interface SubscriptionEstimate {
  // After maintenance, USD per TH per day; never below zero.
  netPerThDay: number
  payoutPerThDay: number
  maintenancePerThDay: number
  planPricePerTh: number
  upgradePricePerTh: number
  totalPaidUsd: number
  days: number
  timeline: SubscriptionMonth[]
  subscription: SubscriptionPlanResult
  oneTime: SubscriptionPlanResult
  eligible: { power: boolean, efficiency: boolean }
}

const isAmount = (value: number) => Number.isFinite(value) && value >= 0
const isPositive = (value: number) => Number.isFinite(value) && value > 0

export function isValidSubscription ({ power, efficiency, priceUsd, firstPaymentTh, months, discountPercent, upgradePricePerTh }: SubscriptionInputs) {
  return isAmount(power) && isPositive(efficiency) && isPositive(priceUsd) && isPositive(firstPaymentTh) &&
    Number.isInteger(months) && months >= 1 && months <= MAX_MONTHS &&
    isAmount(discountPercent) && discountPercent <= 100 &&
    (upgradePricePerTh === undefined || isPositive(upgradePricePerTh))
}

// Payment k is made on day 30 × (k − 1) and its TH earn from that day.
function earnedBy (addedTh: number[], netPerThDay: number, day: number) {
  return addedTh.reduce((total, th, index) => total + th * netPerThDay * Math.max(0, day - index * SUBSCRIPTION_DAYS_PER_MONTH), 0)
}

// The first whole day on which the added TH have earned `target`, payments stopping after the last month.
function subscriptionPaybackDays (addedTh: number[], netPerThDay: number, target: number) {
  if (!(netPerThDay > 0) || !(target > 0)) { return null }
  let earning = 0
  for (let index = 0; index < addedTh.length; index++) {
    earning += addedTh[index]
    const start = index * SUBSCRIPTION_DAYS_PER_MONTH
    const daily = earning * netPerThDay
    const remaining = target - earnedBy(addedTh, netPerThDay, start)
    const end = index === addedTh.length - 1 ? Infinity : start + SUBSCRIPTION_DAYS_PER_MONTH
    if (remaining <= daily * (end - start)) {
      return start + Math.ceil(remaining / daily)
    }
  }
  return null
}

export function estimateSubscription (inputs: SubscriptionInputs, rates: SubscriptionRates): SubscriptionEstimate | null {
  if (!isValidSubscription(inputs) || !isAmount(rates.rewardUsdPerThDay) || !isAmount(rates.kwhPriceUsd) || !isAmount(rates.serviceUsdPerThDay)) {
    return null
  }
  const { power, efficiency, priceUsd, firstPaymentTh, months, discountPercent } = inputs
  const electricity = minerFeeUsd(electricityUsdPerThDay(rates.kwhPriceUsd, efficiency), 1, discountPercent)
  const service = minerFeeUsd(rates.serviceUsdPerThDay, 1, discountPercent)
  const maintenancePerThDay = electricity + service
  const netPerThDay = receivedUsd(rates.rewardUsdPerThDay - maintenancePerThDay)
  const planPricePerTh = priceUsd / firstPaymentTh
  const upgradePricePerTh = inputs.upgradePricePerTh ?? planPricePerTh
  const days = months * SUBSCRIPTION_DAYS_PER_MONTH
  const totalPaidUsd = priceUsd * months

  const addedTh: number[] = []
  const timeline = Array.from({ length: months }, (_, index): SubscriptionMonth => {
    const month = index + 1
    const bonus = bonusPercent(month)
    addedTh.push(firstPaymentTh * (1 + bonus / 100))
    const subscribedTh = addedTh.reduce((total, th) => total + th, 0)
    return {
      month,
      bonusPercent: bonus,
      addedTh: addedTh[index],
      subscribedTh,
      minerTh: power + subscribedTh,
      paidUsd: priceUsd * month,
      minerNetUsd: (power + subscribedTh) * netPerThDay * SUBSCRIPTION_DAYS_PER_MONTH,
      subscribedNetUsd: earnedBy(addedTh, netPerThDay, month * SUBSCRIPTION_DAYS_PER_MONTH)
    }
  })

  const subscribedTh = timeline[timeline.length - 1].subscribedTh
  const oneTimeTh = totalPaidUsd / upgradePricePerTh
  return {
    netPerThDay,
    payoutPerThDay: rates.rewardUsdPerThDay,
    maintenancePerThDay,
    planPricePerTh,
    upgradePricePerTh,
    totalPaidUsd,
    days,
    timeline,
    subscription: {
      th: subscribedTh,
      netUsd: earnedBy(addedTh, netPerThDay, days),
      paybackDays: subscriptionPaybackDays(addedTh, netPerThDay, totalPaidUsd)
    },
    // Bought on the day of the 1st payment, so every TH earns for the whole period.
    oneTime: {
      th: oneTimeTh,
      netUsd: oneTimeTh * netPerThDay * days,
      paybackDays: estimatePaybackDays(totalPaidUsd, oneTimeTh * netPerThDay)
    },
    eligible: { power: power < ELIGIBLE_POWER_BELOW, efficiency: efficiency > ELIGIBLE_EFFICIENCY_ABOVE }
  }
}
