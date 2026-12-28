import type { HistoryPoint, MarketData } from '~/data/gomining'
import { minerDay } from '~/utils/savedMiner'
import type { SavedMiner } from '~/utils/savedMiner'
import { breakevenBtcPrice, breakevenEfficiency, breakevenPayout, isProtected, maintenancePerTh, protectionHistory, receivedUsd, upgradeTarget } from '~/utils/rewardProtection'
import type { ProtectionHistory } from '~/utils/rewardProtection'

// Why a GoMining miner got no reward on a recorded payout, and where it earns again: the reward protection page.
// Every day goes through the homepage calculator's own margin (minerDay), so the page agrees with it, and through
// the shared reward protection rule (utils/rewardProtection.ts).
const SATS_PER_BTC = 100000000

export interface CheckedDay {
  date: string
  point: HistoryPoint
  // The miner's reward and maintenance for the day, USD: sat/TH × TH ÷ 10⁸ × BTC rate, and
  // (kWh price × 24 × W/TH ÷ 1,000 + service) × TH × (1 − discount).
  rewardUsd: number
  maintenanceUsd: number
  // The reward less maintenance, negative when maintenance is higher: what a miner with protection off gets.
  margin: number
  // What GoMining credits under reward protection: the margin, or 0 below zero.
  receivedUsd: number
  // Maintenance less the reward when it is higher, else 0.
  shortfallUsd: number
  protected: boolean
  // The same amounts in sat at the record's BTC rate.
  rewardSat: number
  maintenanceSat: number
  receivedSat: number
  shortfallSat: number
}

export function checkedDay (point: HistoryPoint, miner: SavedMiner, market: MarketData): CheckedDay {
  const { profit } = minerDay(point, miner, market)
  const rewardUsd = point.rewardSatPerThDay * miner.power / SATS_PER_BTC * point.btcPriceUsd
  const maintenanceUsd = maintenancePerTh({ ...point, efficiency: miner.efficiency, discount: miner.discount }) * miner.power
  const received = receivedUsd(profit)
  const shortfall = profit < 0 ? -profit : 0
  const sat = (usd: number) => usd / point.btcPriceUsd * SATS_PER_BTC
  return {
    date: point.date,
    point,
    rewardUsd,
    maintenanceUsd,
    margin: profit,
    receivedUsd: received,
    shortfallUsd: shortfall,
    protected: isProtected(profit),
    rewardSat: point.rewardSatPerThDay * miner.power,
    maintenanceSat: sat(maintenanceUsd),
    receivedSat: sat(received),
    shortfallSat: sat(shortfall)
  }
}

export interface ProtectionCheck {
  latest: CheckedDay
  // Where the miner's reward equals its maintenance at the latest record, other things equal: the BTC price at
  // its sat/TH, the payout in sat/TH at its BTC rate, and the W/TH at the miner's discount.
  breakeven: { btcPrice: number, payout: number, efficiency: number }
  // The highest of GoMining's upgrade targets below the breakeven W/TH, or null when none clears it.
  target: number | null
  // GoMining's best upgrade target, to say how far it falls short.
  bestTarget: number | null
  history: ProtectionHistory<CheckedDay>
}

// The miner at the latest recorded payout and over the last `count` records. `points` is the stored series,
// oldest first; undefined when it is empty.
export function protectionCheck (points: HistoryPoint[], miner: SavedMiner, market: MarketData, count = 14): ProtectionCheck | undefined {
  const point = points.at(-1)
  if (!point) { return undefined }
  const days = points.map(entry => checkedDay(entry, miner, market))
  const latest = days[days.length - 1]
  const perTh = maintenancePerTh({ ...point, efficiency: miner.efficiency, discount: miner.discount })
  const efficiency = breakevenEfficiency({
    rewardUsdPerTh: point.rewardSatPerThDay / SATS_PER_BTC * point.btcPriceUsd,
    kwhPriceUsd: point.kwhPriceUsd,
    serviceUsdPerThDay: point.serviceUsdPerThDay,
    discount: miner.discount
  })
  const targets = market.efficiencyUpgradeSteps.map(step => step.toLevel)
  return {
    latest,
    breakeven: { btcPrice: breakevenBtcPrice(perTh, point.rewardSatPerThDay), payout: breakevenPayout(perTh, point.btcPriceUsd), efficiency },
    target: upgradeTarget(targets, efficiency, miner.efficiency),
    bestTarget: targets.length ? Math.min(...targets) : null,
    history: protectionHistory(days, count)
  }
}
