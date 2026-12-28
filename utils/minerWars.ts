import type { HistoryPoint, MarketData } from '~/data/gomining'
import { minerDay } from '~/utils/savedMiner'
import type { SavedMiner } from '~/utils/savedMiner'
import { DAY_MS } from '~/utils/lock'
import { receivedUsd } from '~/utils/rewardProtection'

// What Mining Mode would have paid a miner over a settled Miner Wars Cycle, from the daily payouts gmt.guru
// recorded, and what a switch between the two modes costs.
//
// A Cycle runs from Tuesday 00:00 UTC to the next Tuesday 00:00 UTC: the seven UTC days Tuesday to Monday. Its
// BTC is credited by 18:00 UTC that Tuesday. https://docs.gomining.com/en/product/miners/rewards#miner-wars-rewards
//
// GoMining records each day's payout in the early UTC morning after it (get-last's createdAt, about 02:00 UTC) and
// the app calls the payout it has just credited "Mining reward for yesterday" (home.balance.desc in
// https://app.gomining.com/assets/i18n/en.json). So the record dated D pays the UTC day before D, and a Cycle's
// days are the records dated from the Wednesday after it starts to the Tuesday it ends.
export const CYCLE_DAYS = 7
const SATS_PER_BTC = 100000000
// Tuesday is day 2 of getUTCDay; 1 January 1970 was a Thursday, day 4.
const TUESDAY = 2
// The hour of the closing Tuesday by which GoMining credits a Cycle's rewards.
export const SETTLED_HOUR_UTC = 18

// Entering and leaving the game each cost one UTC day of Mining Mode reward: the day a farm joins a Clan earns
// none, and after leaving, daily BTC resumes after one complete UTC day in Mining Mode.
// https://docs.gomining.com/en/product/miners/miner-wars#how-to-start-playing
export const SWITCH_DAYS = { join: 1, leave: 1 }

export const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10)
export const dayTime = (date: string) => Date.parse(`${date}T00:00:00Z`)

// The start of the Cycle running at `time`: the latest Tuesday 00:00 UTC at or before it.
export function cycleStart (time: number) {
  const day = Math.floor(time / DAY_MS) * DAY_MS
  const back = (new Date(day).getUTCDay() - TUESDAY + 7) % 7
  return day - back * DAY_MS
}

// A Cycle is settled once its rewards are credited, at 18:00 UTC on the Tuesday it ends.
export const settledAt = (start: number) => start + CYCLE_DAYS * DAY_MS + SETTLED_HOUR_UTC * 60 * 60 * 1000

// The record that pays a UTC mining day: the one dated the day after.
export const recordDate = (day: string) => utcDay(dayTime(day) + DAY_MS)

// The seven UTC mining days of the Cycle starting at `start`, with the record date that pays each.
export function cycleDays (start: number) {
  return Array.from({ length: CYCLE_DAYS }, (_, index) => {
    const day = utcDay(start + index * DAY_MS)
    return { day, recordDate: recordDate(day) }
  })
}

// The settled Cycles with at least one recorded day, newest first. `points` is the stored series, oldest first.
export function settledCycles (points: HistoryPoint[], now: number) {
  if (!points.length) { return [] }
  const recorded = new Set(points.map(point => point.date))
  // The first record pays the day before its date, so the first Cycle is the one running that day.
  const first = cycleStart(dayTime(points[0].date) - DAY_MS)
  const cycles: number[] = []
  for (let start = cycleStart(now); start >= first; start -= CYCLE_DAYS * DAY_MS) {
    if (settledAt(start) <= now && cycleDays(start).some(({ recordDate }) => recorded.has(recordDate))) {
      cycles.push(start)
    }
  }
  return cycles
}

export interface ModeDay {
  // The UTC day mined and the date of the record that pays it.
  day: string
  recordDate: string
  point: HistoryPoint
  // The pool reward and the maintenance for the miner, in BTC at that day's GoMining BTC rate.
  rewardBtc: number
  maintenanceBtc: number
  // What the miner received: the reward less maintenance, never below zero.
  netBtc: number
  netUsd: number
  // True when maintenance exceeded the reward and reward protection kept the day at zero.
  protected: boolean
}

// One recorded day in Mining Mode, through the homepage calculator's own net (minerDay). GoMining's reward
// protection keeps each miner's day at zero when maintenance exceeds the reward: "In Mining mode, protection
// applies to each miner individually" (rewardsSettings.rewardProtection.desc in the app's strings).
export function miningModeDay (point: HistoryPoint, miner: SavedMiner, market: MarketData, day = utcDay(dayTime(point.date) - DAY_MS)): ModeDay {
  const { profit } = minerDay(point, miner, market)
  const rewardBtc = point.rewardSatPerThDay * miner.power / SATS_PER_BTC
  const netUsd = receivedUsd(profit)
  return {
    day,
    recordDate: point.date,
    point,
    rewardBtc,
    maintenanceBtc: Math.max(0, rewardBtc - profit / point.btcPriceUsd),
    netBtc: netUsd / point.btcPriceUsd,
    netUsd,
    protected: profit < 0
  }
}

export interface ModeCycle {
  start: number
  end: number
  // The Cycle's days with a recorded payout.
  days: ModeDay[]
  // The mining days with no recorded payout; with any, the Cycle has no total.
  missing: string[]
  totalBtc?: number
  totalUsd?: number
}

// What Mining Mode would have paid the miner over the Cycle starting at `start`.
export function miningModeCycle (points: HistoryPoint[], start: number, miner: SavedMiner, market: MarketData): ModeCycle {
  const byDate = new Map(points.map(point => [point.date, point]))
  const days: ModeDay[] = []
  const missing: string[] = []
  for (const { day, recordDate } of cycleDays(start)) {
    const point = byDate.get(recordDate)
    if (point) { days.push(miningModeDay(point, miner, market, day)) } else { missing.push(day) }
  }
  const cycle: ModeCycle = { start, end: start + CYCLE_DAYS * DAY_MS, days, missing }
  if (missing.length) { return cycle }
  return {
    ...cycle,
    totalBtc: days.reduce((total, day) => total + day.netBtc, 0),
    totalUsd: days.reduce((total, day) => total + day.netUsd, 0)
  }
}

export type BetterMode = 'mining' | 'minerWars' | 'equal'

// Which mode paid more over the Cycle, and by how much in BTC. Amounts within half a satoshi are equal, since
// GoMining credits whole satoshis.
export function compareModes (miningBtc: number, minerWarsBtc: number) {
  const difference = minerWarsBtc - miningBtc
  const better: BetterMode = Math.abs(difference) * SATS_PER_BTC < 0.5 ? 'equal' : difference > 0 ? 'minerWars' : 'mining'
  return { better, difference: Math.abs(difference), relative: miningBtc > 0 ? difference / miningBtc : undefined }
}

// What each direction of a switch costs: its days of Mining Mode reward at the latest recorded payout.
export function switchCost (latest: HistoryPoint, miner: SavedMiner, market: MarketData) {
  const day = miningModeDay(latest, miner, market)
  const cost = (days: number) => ({ days, btc: day.netBtc * days, usd: day.netUsd * days })
  return { day, join: cost(SWITCH_DAYS.join), leave: cost(SWITCH_DAYS.leave) }
}
