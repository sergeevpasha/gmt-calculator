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
