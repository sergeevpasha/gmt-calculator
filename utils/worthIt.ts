import { estimatePaybackDays, INVESTMENT_BUDGETS, useInvest } from '~/composables/useInvest'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import type { HistoryPoint, MarketData } from '~/data/gomining'
import { efficiencyLevels, payoutGap, rewardChanges } from '~/utils/rewards'
import { receivedUsd } from '~/utils/rewardProtection'

const asPayout = (market: MarketData) => ({ ...market, date: market.incomeDate.slice(0, 10) })

export function paybackRows (market: MarketData) {
  const { minerPrice, maxPower, nftProfitCalculator } = useInvest(() => market)
  const { btcPriceUsd, rewardSatPerThDay } = market
  const largestBudget = Math.max(...INVESTMENT_BUDGETS)
  const powerLimit = maxPower()

  return efficiencyLevels(EFFICIENCY_RANGE).map((efficiency) => {
    const { powerCostC1: electricityUsd, serviceCostC2, profit } = nftProfitCalculator(efficiency, 1, 0, rewardSatPerThDay, btcPriceUsd)
    const feesUsd = electricityUsd + serviceCostC2
    const netPayoutUsd = receivedUsd(profit)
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
      const miner = nftProfitCalculator(efficiency, size.power, 0, rewardSatPerThDay, btcPriceUsd)
      return { ...size, days: estimatePaybackDays(miner.price, miner.profit) }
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
  const archiveGaps = points.slice(1).flatMap((point, index) => {
    const gap = payoutGap(points[index].date, point.date)
    return gap ? [gap] : []
  })
  const afterArchiveGap = recordedThrough && latest ? payoutGap(recordedThrough.date, latest.date) : undefined
  return { first, recordedThrough, latest, change, archiveGaps, afterArchiveGap }
}
