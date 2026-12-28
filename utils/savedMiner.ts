import { useInvest } from '~/composables/useInvest'
import type { HistoryPoint, MarketData } from '~/data/gomining'
import { isRecord } from '~/utils/isRecord'

// The miner a visitor checked in the homepage NFT calculator, kept in their browser's localStorage and nowhere
// else: no cookie, no request and no analytics parameter carries it.
export interface SavedMiner {
  efficiency: number
  power: number
  discount: number
}

export interface MinerLimits {
  minEfficiency: number
  maxEfficiency: number
  maxPower: number
}

export const SAVED_MINER_KEY = 'gmt-guru:miner'
// Bumped when the stored shape changes; an entry of another version is dropped like a malformed one.
const SAVED_MINER_VERSION = 1
// sessionStorage flag that limits the returning-view analytics event to one per visit.
export const RETURNING_VIEW_KEY = 'gmt-guru:returning-miner-view'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// The same bounds the NFT calculator accepts, so a restored miner always calculates.
export function isValidMiner (value: unknown, limits: MinerLimits): value is SavedMiner {
  if (!isRecord(value)) { return false }
  const { efficiency, power, discount } = value
  return typeof efficiency === 'number' && Number.isInteger(efficiency) && efficiency >= limits.minEfficiency && efficiency <= limits.maxEfficiency &&
    typeof power === 'number' && Number.isInteger(power) && power >= 1 && power <= limits.maxPower &&
    typeof discount === 'number' && Number.isFinite(discount) && discount >= 0 && discount <= 100
}

// The saved entry, or null when there is none or it cannot be used: not JSON, another version, or values outside
// what the calculator accepts.
export function parseSavedMiner (raw: string | null | undefined, limits: MinerLimits): SavedMiner | null {
  if (!raw) { return null }
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(value) || value.v !== SAVED_MINER_VERSION || !isValidMiner(value, limits)) { return null }
  return { efficiency: value.efficiency, power: value.power, discount: value.discount }
}

export const serializeMiner = ({ efficiency, power, discount }: SavedMiner) =>
  JSON.stringify({ v: SAVED_MINER_VERSION, efficiency, power, discount })

// Storage can be missing or throw (private modes, blocked site data, a full quota). The calculator then works as
// before, just without remembering.
export function readSavedMiner (storage: Store | undefined, limits: MinerLimits): SavedMiner | null {
  if (!storage) { return null }
  try {
    const raw = storage.getItem(SAVED_MINER_KEY)
    const miner = parseSavedMiner(raw, limits)
    // A malformed entry would otherwise be read and rejected on every visit.
    if (raw !== null && !miner) { storage.removeItem(SAVED_MINER_KEY) }
    return miner
  } catch {
    return null
  }
}

export function storeMiner (storage: Store | undefined, miner: SavedMiner) {
  try {
    storage?.setItem(SAVED_MINER_KEY, serializeMiner(miner))
  } catch {}
}

export function clearSavedMiner (storage: Store | undefined) {
  try {
    storage?.removeItem(SAVED_MINER_KEY)
  } catch {}
}

// True the first time it is asked in a visit (a browser tab's session), false after. Without sessionStorage it
// answers true, and the caller's own once-per-page guard applies.
export function firstTimeThisVisit (storage: Store | undefined, key: string) {
  try {
    if (!storage) { return true }
    if (storage.getItem(key)) { return false }
    storage.setItem(key, '1')
    return true
  } catch {
    return true
  }
}

export interface MinerDay {
  point: HistoryPoint
  // The day's margin: the reward less electricity and the service fee with its discount, in USD. Negative when
  // maintenance was higher, which a miner pays only with reward protection off.
  profit: number
  // What GoMining credited the miner that day under reward protection, in USD: the margin, or 0 below zero.
  received: number
  // The W/TH below which the miner earned that day at its discount.
  breakeven: number
}

export interface MinerPayouts {
  latest: MinerDay
  // The day recorded before the latest one, whatever its date; absent with a single recorded day.
  previous?: MinerDay
  // Change of the received payout from the previous recorded day, absolute and relative to its size.
  change?: number
  relative?: number
}

// One recorded day through the NFT calculator's own estimate: that day's sat reward per TH and GoMining's BTC
// rate as the market inputs, and that day's electricity and service fees.
export function minerDay (point: HistoryPoint, miner: SavedMiner, market: MarketData): MinerDay {
  const { nftProfitCalculator } = useInvest(() => ({ ...market, kwhPriceUsd: point.kwhPriceUsd, serviceUsdPerThDay: point.serviceUsdPerThDay }))
  const { profit, received, breakeven } = nftProfitCalculator(miner.efficiency, miner.power, miner.discount, point.rewardSatPerThDay, point.btcPriceUsd)
  return { point, profit, received, breakeven }
}

// The saved miner's received payout on the latest recorded day and how it compares with the day recorded before.
// `points` is the stored series, oldest first.
export function minerPayouts (points: HistoryPoint[], miner: SavedMiner, market: MarketData): MinerPayouts | undefined {
  const last = points[points.length - 1]
  if (!last) { return undefined }
  const latest = minerDay(last, miner, market)
  const before = points[points.length - 2]
  if (!before) { return { latest } }
  const previous = minerDay(before, miner, market)
  const change = latest.received - previous.received
  return { latest, previous, change, relative: previous.received !== 0 ? change / previous.received : undefined }
}
