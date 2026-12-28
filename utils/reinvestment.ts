import { useInvest } from '~/composables/useInvest'
import type { MarketData } from '~/data/gomining'
import { receivedUsd } from '~/utils/rewardProtection'

interface ReinvestmentInputs {
  starting: { power: number } | { budget: number }
  efficiency: number
  discount: number
  reinvestPercent: number
  intervalDays: number
  horizonDays: number
}

const checkpoints = [0, 30, 90, 180, 365, 540, 730]

export function projectReinvestment (market: MarketData, inputs: ReinvestmentInputs) {
  const { nftProfitCalculator, bestOption } = useInvest(() => market)
  const { starting, efficiency, discount, reinvestPercent, intervalDays, horizonDays } = inputs
  const { rewardSatPerThDay, btcPriceUsd } = market
  const miner = 'power' in starting
    ? nftProfitCalculator(efficiency, starting.power, discount, rewardSatPerThDay, btcPriceUsd)
    : bestOption(starting.budget, btcPriceUsd, rewardSatPerThDay, discount, efficiency)

  const pricePerTh = miner.power ? miner.price / miner.power : 0
  const startingPayoutUsd = receivedUsd(miner.profit)
  const share = pricePerTh > 0 && startingPayoutUsd > 0 && intervalDays > 0 ? reinvestPercent / 100 : 0
  let power = miner.power
  let dailyNetUsd = miner.profit
  let rewardThroughPurchase = 0
  let lastPurchaseDay = 0

  const timeline = checkpoints.filter(day => day <= horizonDays).map((day) => {
    if (share > 0) {
      while (lastPurchaseDay + intervalDays <= day) {
        // This interval earns at its starting power. The purchase affects rewards from the following day.
        const rewardUsd = dailyNetUsd * intervalDays
        rewardThroughPurchase += rewardUsd
        power += rewardUsd * share / pricePerTh
        dailyNetUsd = miner.profit * (power / miner.power)
        lastPurchaseDay += intervalDays
      }
    }

    const rewardSincePurchase = Math.max(0, dailyNetUsd) * (day - lastPurchaseDay)
    return {
      day,
      withReinvestment: {
        power,
        dailyNetUsd,
        paidOutUsd: (rewardThroughPurchase + rewardSincePurchase) * (1 - share),
        pendingUsd: rewardSincePurchase * share
      },
      withoutReinvestment: {
        power: miner.power,
        dailyNetUsd: miner.profit,
        paidOutUsd: startingPayoutUsd * day
      }
    }
  })

  return { miner, pricePerTh, timeline }
}
