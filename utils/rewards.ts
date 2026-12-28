import type { HistoryPoint } from '~/data/gomining'
import { electricityUsdPerThDay } from '~/utils/minerFees'
import { isProtected, receivedUsd } from '~/utils/rewardProtection'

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
  // The margin: the payout less maintenance, negative when maintenance is higher (the shortfall).
  netUsd: number
  netSat: number
  // What GoMining credits under reward protection: the margin, or 0 below zero.
  receivedUsd: number
  receivedSat: number
  protected: boolean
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
// original USD reward and fee rates, before any discount, and what reward protection credits for it.
export function netPerTh (point: HistoryPoint, efficiency: number): NetPerTh {
  const electricityUsd = electricityUsdPerThDay(point.kwhPriceUsd, efficiency)
  const netUsd = point.rewardUsdPerThDay - electricityUsd - point.serviceUsdPerThDay
  const netSat = netUsd / point.btcPriceUsd * SATS_PER_BTC
  const received = receivedUsd(netUsd)
  return { efficiency, electricityUsd, netUsd, netSat, receivedUsd: received, receivedSat: received === 0 ? 0 : netSat, protected: isProtected(netUsd) }
}

export const efficiencyLevels = (range: { min: number, max: number }) =>
  Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index)

// Below this relative size a change shows as 0.0 % and is not worth explaining.
export const NEGLIGIBLE_CHANGE = 0.0005

export interface DailyChange {
  latest: HistoryPoint
  // The payout recorded before the latest one, whatever its date; absent with a single recorded day.
  previous?: HistoryPoint
  // The UTC dates between the two with no recorded payout, when they are not consecutive days.
  gap?: { start: string, end: string }
  // Change of the payout per TH, absolute and relative.
  satChange?: number
  usdChange?: number
  satRelative?: number
  usdRelative?: number
  // The USD change split into its causes: fewer or more sats per TH, valued at the earlier BTC rate, and the
  // move of the BTC rate applied to the latest sats. The two add up to `usdChange`.
  networkUsd?: number
  priceUsd?: number
  // What the service fee change does to what one TH keeps: the opposite of the fee's change.
  serviceUsd?: number
  kwhChange?: number
  // The sats per TH, or GoMining's BTC rate, moved by less than NEGLIGIBLE_CHANGE.
  networkNegligible?: boolean
  priceNegligible?: boolean
  // Both payout figures moved by less than NEGLIGIBLE_CHANGE and the fees stayed the same.
  negligible?: boolean
}

// How the latest recorded payout differs from the one recorded before it, and what moved it.
// `points` is the stored series, oldest first.
export function dailyChange (points: HistoryPoint[]): DailyChange | undefined {
  const latest = points[points.length - 1]
  if (!latest) { return undefined }
  const previous = points[points.length - 2]
  if (!previous) { return { latest } }

  const satChange = latest.rewardSatPerThDay - previous.rewardSatPerThDay
  const usdChange = latest.rewardUsdPerThDay - previous.rewardUsdPerThDay
  const networkUsd = satChange / SATS_PER_BTC * previous.btcPriceUsd
  const serviceUsd = previous.serviceUsdPerThDay - latest.serviceUsdPerThDay
  const kwhChange = latest.kwhPriceUsd - previous.kwhPriceUsd
  const satRelative = relative(latest.rewardSatPerThDay, previous.rewardSatPerThDay)
  const usdRelative = relative(latest.rewardUsdPerThDay, previous.rewardUsdPerThDay)
  const small = (value?: number) => value !== undefined && Math.abs(value) < NEGLIGIBLE_CHANGE
  return {
    latest,
    previous,
    gap: payoutGap(previous.date, latest.date),
    satChange,
    usdChange,
    satRelative,
    usdRelative,
    networkUsd,
    // The remainder, so the parts add up exactly even though the stored sat figure is rounded.
    priceUsd: usdChange - networkUsd,
    serviceUsd,
    kwhChange,
    networkNegligible: small(satRelative),
    priceNegligible: small(relative(latest.btcPriceUsd, previous.btcPriceUsd)),
    negligible: small(satRelative) && small(usdRelative) && Math.abs(serviceUsd) < 1e-9 && Math.abs(kwhChange) < 1e-9
  }
}
