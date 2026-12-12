import type { HistoryPoint } from '~/data/gomining'
import { electricityUsdPerThDay } from '~/utils/minerFees'

const DAY_MS = 24 * 60 * 60 * 1000
const SATS_PER_BTC = 100000000

const dayTime = (date: string) => Date.parse(`${date}T00:00:00Z`)
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10)

// The inclusive UTC date range with no reading between two observations.
export function payoutGap (previousDate: string, nextDate: string) {
  const first = dayTime(previousDate) + DAY_MS
  const last = dayTime(nextDate) - DAY_MS
  return first <= last ? { start: utcDay(first), end: utcDay(last) } : undefined
}

export interface RewardChange {
  // Length of the period in days, or null for the change since the series began.
  days: number | null
  // The UTC date to compare against, even when there is no payout on that date.
  targetDate?: string
  // The recorded payout on the target date, when available.
  from?: HistoryPoint
  // Relative change of the sat and USD reward per TH, e.g. -0.12 for 12 % lower.
  satChange?: number
  usdChange?: number
}

export interface NetPerTh {
  efficiency: number
  electricityUsd: number
  netUsd: number
  netSat: number
}

const relative = (now: number, then: number) => then > 0 ? (now - then) / then : undefined

// How the latest payout compares with `periods` days earlier and with the first recorded day.
// `points` is the stored series, oldest first.
export function rewardChanges (points: HistoryPoint[], periods: number[] = [7, 30, 90]): RewardChange[] {
  const latest = points[points.length - 1]
  if (!latest) { return [] }
  const latestTime = dayTime(latest.date)
  const first = points.length > 1 ? points[0] : undefined
  const rows: RewardChange[] = [
    ...periods.map((days) => {
      const targetDate = utcDay(latestTime - days * DAY_MS)
      return { days, targetDate, from: points.find(point => point.date === targetDate) }
    }),
    { days: null, targetDate: first?.date, from: first }
  ]
  return rows.map(row => row.from
    ? {
        ...row,
        satChange: relative(latest.rewardSatPerThDay, row.from.rewardSatPerThDay),
        usdChange: relative(latest.rewardUsdPerThDay, row.from.rewardUsdPerThDay)
      }
    : row)
}

// What one TH earned on a recorded day after electricity at `efficiency` W/TH and the service fee, at the
// original USD reward and fee rates, before any discount.
export function netPerTh (point: HistoryPoint, efficiency: number): NetPerTh {
  const electricityUsd = electricityUsdPerThDay(point.kwhPriceUsd, efficiency)
  const netUsd = point.rewardUsdPerThDay - electricityUsd - point.serviceUsdPerThDay
  return { efficiency, electricityUsd, netUsd, netSat: netUsd / point.btcPriceUsd * SATS_PER_BTC }
}

export const efficiencyLevels = (range: { min: number, max: number }) =>
  Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index)
