import { INVESTMENT_BUDGETS, useInvest } from '~/composables/useInvest'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import type { HistoryPoint, MarketData } from '~/data/gomining'
import { DAY_MS, efficiencyLevels, netPerTh, rewardChanges } from '~/utils/rewards'

const asPayout = (market: MarketData) => ({ ...market, date: market.incomeDate.slice(0, 10) })

export function paybackRows (market: MarketData) {
  const { minerPrice, maxPower } = useInvest(() => market)
  const payout = asPayout(market)
  const largestBudget = Math.max(...INVESTMENT_BUDGETS)
  const powerLimit = maxPower()

  return efficiencyLevels(EFFICIENCY_RANGE).map((efficiency) => {
    const { electricityUsd, netUsd } = netPerTh(payout, efficiency)
    const feesUsd = electricityUsd + market.serviceUsdPerThDay
    const netPayoutUsd = Math.max(0, netUsd)
    const sizes = []

    for (let power = 1; power <= powerLimit; power++) {
      const price = minerPrice(power, efficiency)
      if (price > 0 && price <= largestBudget) { sizes.push({ power, price }) }
    }

    // Search by size, since a price step can make a larger miner cheaper than a smaller one.
    sizes.reverse()
    const estimates = INVESTMENT_BUDGETS.map((budget) => {
      const size = sizes.find(({ price }) => price <= budget)
      if (!size) { return null }
      const daily = netPayoutUsd * size.power
      return { ...size, days: daily > 0 ? Math.ceil(size.price / daily) : null }
    })

    return { efficiency, electricityUsd, feesUsd, netPayoutUsd, estimates }
  })
}

export function comparePayoutHistory (points: HistoryPoint[], market?: MarketData | null) {
  const first = points[0]
  const recordedThrough = points[points.length - 1]
  const current = market && asPayout(market)
  const latest = current && (!recordedThrough || current.date > recordedThrough.date) ? current : recordedThrough
  const change = first && latest && first.date !== latest.date ? rewardChanges([first, latest], [])[0] : undefined
  const hasGap = !!(recordedThrough && latest && Date.parse(latest.date) - Date.parse(recordedThrough.date) > DAY_MS)
  return { first, recordedThrough, latest, change, hasGap }
}
