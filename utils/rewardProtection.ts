// GoMining's reward protection, the one rule every gmt.guru figure for what a miner receives follows.
//
// When a miner's maintenance is higher than its reward, GoMining pays it nothing that day and charges nothing: the
// day is zero, not a loss. Protection is on by default and is the only setting for a miner whose maintenance is
// paid in BTC or whose rewards are reinvested. In Mining mode it applies to each miner on its own.
// https://docs.gomining.com/en/product/miners/rewards ("the protection against negative rewards is activated")
// https://app.gomining.com/assets/i18n/en.json (rewardsSettings.rewardProtection.desc, rewardSettings.rewardProtection.disabled)
//
// With protection off, which GoMining allows only when maintenance is paid in GOMINING without reinvesting, the
// full BTC is credited and maintenance is charged in GOMINING, so the margin below zero is a real cost. The
// calculators keep that figure as the protection-off line.

// A day's margin is the reward less maintenance, for one miner, in USD; negative when maintenance is higher.

// What GoMining credits for the day under reward protection.
export function receivedUsd (margin: number) {
  return margin > 0 ? margin : 0
}

// True when maintenance is higher than the reward, so protection holds the day at zero.
export function isProtected (margin: number) {
  return margin < 0
}

// What a change to the miner, such as an upgrade or a discount, adds to what it receives each day at the same
// payout: received after the change minus received before it.
export function addedUsd (marginBefore: number, marginAfter: number) {
  return receivedUsd(marginAfter) - receivedUsd(marginBefore)
}

// Days for what a change adds to repay its cost, rounded up to a whole day, or null when it adds nothing at this
// payout and so never pays back.
export function protectedPaybackDays (cost: number, added: number) {
  return cost > 0 && added > 0 ? Math.ceil(cost / added) : null
}

export interface BreakevenInputs {
  // The day's reward per TH, USD.
  rewardUsdPerTh: number
  kwhPriceUsd: number
  serviceUsdPerThDay: number
  // Maintenance discount, %.
  discount: number
}

// The W/TH at which maintenance equals the reward: a miner above it is under reward protection, one below it
// earns. (reward per TH ÷ (1 − discount) − service per TH) × 1,000 ÷ (kWh price × 24). Infinity when the discount
// or a free kWh leaves no efficiency protected; zero or less when even the service fee is higher than the reward.
export function breakevenEfficiency ({ rewardUsdPerTh, kwhPriceUsd, serviceUsdPerThDay, discount }: BreakevenInputs) {
  const remaining = 1 - discount / 100
  const perWatt = kwhPriceUsd * 24 / 1000
  if (remaining <= 0 || perWatt <= 0) { return Infinity }
  return (rewardUsdPerTh / remaining - serviceUsdPerThDay) / perWatt
}

// Orders two miners by what they receive, then, when both receive the same (as every protected miner receives
// zero), by the margin with protection off, then by the lower price. True when `a` is the better buy.
export function receivesMore (a: { margin: number, price: number }, b: { margin: number, price: number }) {
  const received = receivedUsd(a.margin) - receivedUsd(b.margin)
  if (received !== 0) { return received > 0 }
  if (a.margin !== b.margin) { return a.margin > b.margin }
  return a.price < b.price
}

const SATS_PER_BTC = 100000000

export interface MaintenanceInputs {
  kwhPriceUsd: number
  serviceUsdPerThDay: number
  efficiency: number
  // Maintenance discount, %.
  discount: number
}

// A miner's maintenance per TH and day, in USD: (kWh price × 24 × W/TH ÷ 1,000 + service) × (1 − discount).
export function maintenancePerTh ({ kwhPriceUsd, serviceUsdPerThDay, efficiency, discount }: MaintenanceInputs) {
  return (kwhPriceUsd * 24 * efficiency / 1000 + serviceUsdPerThDay) * (1 - discount / 100)
}

// The BTC price at which the reward equals maintenance, at a payout of `satPerTh`: maintenance per TH ÷ (sat/TH ÷
// 10⁸). Below it the miner is under reward protection, other things equal. Infinity when the payout is zero.
export function breakevenBtcPrice (maintenanceUsdPerTh: number, satPerTh: number) {
  return satPerTh > 0 ? maintenanceUsdPerTh * SATS_PER_BTC / satPerTh : Infinity
}

// The payout per TH, in sat, at which the reward equals maintenance at GoMining's BTC rate `btcPriceUsd`:
// maintenance per TH × 10⁸ ÷ BTC rate. Below it the miner is under reward protection, other things equal.
export function breakevenPayout (maintenanceUsdPerTh: number, btcPriceUsd: number) {
  return btcPriceUsd > 0 ? maintenanceUsdPerTh * SATS_PER_BTC / btcPriceUsd : Infinity
}

// The upgrade that gets a miner out of reward protection with the least change: the highest of GoMining's upgrade
// targets (efficiencyUpgradeSteps' levels) below both the breakeven W/TH and the miner's own W/TH. null when none
// clears the breakeven.
export function upgradeTarget (targets: number[], breakeven: number, efficiency: number) {
  const below = targets.filter(target => target < breakeven && target < efficiency)
  return below.length ? Math.max(...below) : null
}

const DAY_MS = 24 * 60 * 60 * 1000
const dayTime = (date: string) => Date.parse(`${date}T00:00:00Z`)
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10)

// The record dates missing between two records, as an inclusive range, or undefined when they are consecutive.
export function missingRecords (previousDate: string, nextDate: string) {
  const first = dayTime(previousDate) + DAY_MS
  const last = dayTime(nextDate) - DAY_MS
  return first <= last ? { start: utcDay(first), end: utcDay(last) } : undefined
}

export interface RecordedDay {
  // The record's date.
  date: string
  // The day's margin, reward less maintenance, USD; negative when maintenance was higher.
  margin: number
}

export type RecordRow<T extends RecordedDay> =
  | { kind: 'record', entry: T }
  | { kind: 'missing', start: string, end: string }

export interface ProtectionHistory<T extends RecordedDay> {
  // The last `count` records, newest first, with a row naming each run of missing records between them.
  rows: RecordRow<T>[]
  // How many of those records reward protection held at zero, out of how many.
  protectedCount: number
  recordCount: number
  // The latest record of the whole series on which the miner received something, or undefined when none.
  lastEarned?: T
  // When the latest record is protected, the first record of that protected run: the record after lastEarned,
  // or the first record of the series when it never earned.
  protectedSince?: T
  // The runs of missing records after lastEarned (after the first record when it never earned), oldest first:
  // the miner may have earned on those days.
  missingSinceEarned: Array<{ start: string, end: string }>
}

// What reward protection did to the miner over the recorded series. `entries` is one per record, oldest first.
export function protectionHistory<T extends RecordedDay> (entries: T[], count = 14): ProtectionHistory<T> {
  const recent = entries.slice(-count)
  const rows: RecordRow<T>[] = []
  recent.forEach((entry, index) => {
    const previous = index > 0 ? recent[index - 1] : undefined
    const gap = previous && missingRecords(previous.date, entry.date)
    // Newest first: a missing run sits below the record after it and above the record before it.
    if (gap) { rows.unshift({ kind: 'missing', ...gap }) }
    rows.unshift({ kind: 'record', entry })
  })
  let earnedIndex = -1
  entries.forEach((entry, index) => { if (receivedUsd(entry.margin) > 0) { earnedIndex = index } })
  const lastEarned = earnedIndex >= 0 ? entries[earnedIndex] : undefined
  const latest = entries.at(-1)
  const protectedSince = latest && isProtected(latest.margin) ? entries[earnedIndex + 1] : undefined
  const since = entries.slice(Math.max(0, earnedIndex))
  const missingSinceEarned = since.flatMap((entry, index) => {
    const gap = index > 0 ? missingRecords(since[index - 1].date, entry.date) : undefined
    return gap ? [gap] : []
  })
  return {
    rows,
    protectedCount: recent.filter(entry => isProtected(entry.margin)).length,
    recordCount: recent.length,
    lastEarned,
    protectedSince,
    missingSinceEarned
  }
}

// Decimals, from `min` up to `max`, at which two USD amounts no longer print the same, so a note that compares
// them never shows two equal figures: $1.16208 against $1.15996 needs three, $1.162 against $1.160.
export function distinctDecimals (a: number, b: number, min = 2, max = 4) {
  for (let digits = min; digits < max; digits++) {
    if (Math.abs(a).toFixed(digits) !== Math.abs(b).toFixed(digits)) { return digits }
  }
  return max
}

// Decimals for a shortfall or other small USD amount above zero: four below a cent, so it never prints as $0.00.
export const smallAmountDecimals = (value: number) => value !== 0 && Math.abs(value) < 0.01 ? 4 : 2

// Decimals for what a change adds a day: at most three significant digits, at least two decimals, so a sub-cent
// figure stays visible ($0.0726, $0.553, $0.000866) without the eight decimals of a fee saving.
export function addedDecimals (value: number) {
  const size = Math.abs(value)
  if (!(size > 0) || !Number.isFinite(size)) { return 2 }
  return Math.max(2, 3 - (Math.floor(Math.log10(size)) + 1))
}
