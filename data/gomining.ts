// GoMining market data used by the calculators, the AI miner calculator included.
//
// Read from GoMining's public API (the same endpoints app.gomining.com calls, no token required):
//   POST https://api.gomining.com/api/nft-income-aggregation/get-last    daily pool payout, fees and BTC rate
//   GET  https://api.gomining.com/api/nft-collection/find-all-generative  Bitcoin and AI miners GoMining sells, with prices
//   POST https://api.gomining.com/api/nft/get-upgrade-rate                the W/TH step tables
//
// Miner prices come from the price ladders GoMining publishes and the per-W/TH valuation steps from
// get-upgrade-rate, put together in composables/useInvest.ts. Every price and rate must come from these
// responses: primary-market data only, nothing hardcoded or fitted.
// `gomining-snapshot.json` stores the last raw responses and is the fallback when the API is unreachable.
// Refresh it with: docker compose exec -T dashboard yarn update-snapshot
import raw from './gomining-snapshot.json'
import { EFFICIENCY_RANGE } from './efficiency'
import { isRecord } from '~/utils/isRecord'

export { EFFICIENCY_RANGE }

export interface IncomeAggregation {
  createdAt: string
  btcCourseInUsd: number
  // Gross pool payout, USD per TH per day.
  totalIncomePerThToday: number
  // Gross pool payout over the last 365 days, USD per TH. GoMining sometimes leaves it out.
  totalIncomePerTh?: number
  // Electricity, USD per TH per W/TH per day (kWh price * 24 / 1000).
  c1ValuePerThPerWtToday: number
  // Service fee, USD per TH per day.
  c2ValuePerThToday: number
  c3ValuePerThToday?: number
  c4ValuePerThToday?: number
}

export interface GenerativePreset {
  power: number
  energyEfficiency: number
  priceUsdt: number
}

export interface UpgradeStep { toLevel: number, priceUsd: number }

export interface UpgradeRates {
  // Sets what one TH is worth at each W/TH level, so it prices the efficiencies GoMining does not list.
  powerUpgradePriceConfig: UpgradeStep[]
  // What GoMining charges an owner to improve a miner by one W/TH. Reference only.
  energyEfficiencyUpgradePriceConfig: UpgradeStep[]
}

export interface GoMiningSnapshot {
  fetchedAt: string
  income: IncomeAggregation
  presets: GenerativePreset[]
  // The catalog's AI miners, from the same response as `presets`. `energyEfficiency` is W per TF here.
  // Readings stored before the AI miner page existed have none.
  aiPresets?: GenerativePreset[]
  upgrades: UpgradeRates
}

export interface MinerPreset {
  power: number
  priceUsd: number
}

// One AI miner size GoMining sells: TF of NVIDIA GPU power, its price and its energy factor.
export interface AiMinerPreset {
  power: number
  priceUsd: number
  wattsPerTf: number
}

// The miner sizes and prices GoMining lists at one efficiency.
export interface EfficiencyLadder {
  efficiency: number
  presets: MinerPreset[]
}

// One day of the payout series the daily cron records, derived through normalizeMarket so every figure
// matches what the calculators use. `date` is GoMining's payout date, not the day the cron ran.
export interface HistoryPoint {
  date: string
  rewardUsdPerThDay: number
  rewardSatPerThDay: number
  btcPriceUsd: number
  kwhPriceUsd: number
  serviceUsdPerThDay: number
}

export interface MarketData {
  source: 'live' | 'snapshot'
  fetchedAt: string
  incomeDate: string
  btcPriceUsd: number
  rewardUsdPerThDay: number
  rewardSatPerThDay: number
  averageRewardUsdPerThDay: number
  kwhPriceUsd: number
  serviceUsdPerThDay: number
  // The efficiency GoMining sells; its listed ladder is in `miners`.
  referenceEfficiency: number
  // Price of 1 TH at the reference efficiency, estimated if the catalog has no 1 TH listing there.
  basePriceUsd: number
  // Full step table that values a TH at each W/TH level; every level matters, not just 12 to 19.
  powerUpgradeSteps: UpgradeStep[]
  // Per-TH cost of upgrading an owned miner one W/TH, by target level from the best up. Reference only.
  efficiencyUpgradeSteps: UpgradeStep[]
  // Every price ladder GoMining publishes, best efficiency first. Prices for the efficiencies it does not
  // publish are interpolated between these, or stepped down from the least efficient one.
  ladders: EfficiencyLadder[]
  // The reference ladder, kept for display.
  miners: MinerPreset[]
  // The AI miner sizes in the same catalog reading, smallest first. Empty when the reading has none.
  aiMiners: AiMinerPreset[]
}

const isPositive = (value: unknown): value is number => typeof value === 'number' && value > 0
const isAmount = (value: unknown): value is number => typeof value === 'number' && value >= 0
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const round = (value: number, digits: number) => Number(value.toFixed(digits))

function readIncome (income: unknown): IncomeAggregation {
  if (!isRecord(income) || typeof income.createdAt !== 'string' || !isPositive(income.btcCourseInUsd) || !isAmount(income.totalIncomePerThToday) || !isAmount(income.c1ValuePerThPerWtToday) || !isAmount(income.c2ValuePerThToday)) {
    throw new Error('GoMining income aggregation is malformed')
  }
  return {
    createdAt: income.createdAt,
    btcCourseInUsd: income.btcCourseInUsd,
    totalIncomePerThToday: income.totalIncomePerThToday,
    totalIncomePerTh: isAmount(income.totalIncomePerTh) ? income.totalIncomePerTh : undefined,
    c1ValuePerThPerWtToday: income.c1ValuePerThPerWtToday,
    c2ValuePerThToday: income.c2ValuePerThToday,
    c3ValuePerThToday: isAmount(income.c3ValuePerThToday) ? income.c3ValuePerThToday : undefined,
    c4ValuePerThToday: isAmount(income.c4ValuePerThToday) ? income.c4ValuePerThToday : undefined
  }
}

type MinerKind = 'miner' | 'ai-miner'

// A row of one of GoMining's lists as a one-item array, or an empty one when the row is unusable or another
// kind of miner, for flatMap. The live catalog labels every row. A parsed reading drops the label: its
// `aiPresets` hold only AI miners, and its `presets`, like legacy snapshots, only Bitcoin miners at whole
// W/TH levels.
const readPreset = (kind: MinerKind, unlabelled: (row: Record<string, unknown>) => MinerKind | undefined) => (row: unknown): GenerativePreset[] => {
  if (!isRecord(row) || !isPositive(row.power) || !isPositive(row.energyEfficiency) || !isPositive(row.priceUsdt)) {
    return []
  }

  const nftType = isRecord(row.metaData) ? row.metaData.nftType : undefined
  const rowKind = nftType === undefined ? unlabelled(row) : nftType
  return rowKind === kind ? [{ power: row.power, energyEfficiency: row.energyEfficiency, priceUsdt: row.priceUsdt }] : []
}
const legacyBitcoinRow = (row: Record<string, unknown>): MinerKind | undefined => Number.isInteger(row.energyEfficiency) ? 'miner' : undefined

const byEfficiencyAndPower = (a: GenerativePreset, b: GenerativePreset) => a.energyEfficiency - b.energyEfficiency || a.power - b.power

const readStep = (row: unknown): UpgradeStep[] =>
  isRecord(row) && typeof row.toLevel === 'number' && Number.isInteger(row.toLevel) && isAmount(row.priceUsd)
    ? [{ toLevel: row.toLevel, priceUsd: row.priceUsd }]
    : []

// GoMining's responses are the one input nothing in this codebase controls, so they are checked here, field by
// field, and trusted everywhere after. Rows the calculators cannot use are dropped; an unusable payout throws.
export function parseSnapshot (value: unknown): GoMiningSnapshot {
  if (!isRecord(value) || typeof value.fetchedAt !== 'string') {
    throw new Error('GoMining snapshot is malformed')
  }
  const upgrades: Record<string, unknown> = isRecord(value.upgrades) ? value.upgrades : {}
  // A raw catalog keeps both kinds in `presets`; a parsed reading already holds the AI miners apart.
  const aiPresets = value.aiPresets === undefined
    ? list(value.presets).flatMap(readPreset('ai-miner', legacyBitcoinRow))
    : list(value.aiPresets).flatMap(readPreset('ai-miner', () => 'ai-miner'))
  return {
    fetchedAt: value.fetchedAt,
    income: readIncome(value.income),
    presets: list(value.presets).flatMap(readPreset('miner', legacyBitcoinRow)).sort(byEfficiencyAndPower),
    aiPresets: aiPresets.sort(byEfficiencyAndPower),
    upgrades: {
      powerUpgradePriceConfig: list(upgrades.powerUpgradePriceConfig).flatMap(readStep),
      energyEfficiencyUpgradePriceConfig: list(upgrades.energyEfficiencyUpgradePriceConfig).flatMap(readStep)
    }
  }
}

// Interpolate between listed sizes and scale the nearest price per TH outside that range.
export function priceOnLadder ({ presets }: EfficiencyLadder, power: number) {
  const first = presets[0]
  const last = presets[presets.length - 1]
  if (power <= first.power) {
    return first.priceUsd * power / first.power
  }
  if (power >= last.power) {
    return last.priceUsd * power / last.power
  }
  const index = presets.findIndex(preset => preset.power >= power)
  const lower = presets[index - 1]
  const upper = presets[index]
  return lower.priceUsd + (upper.priceUsd - lower.priceUsd) * (power - lower.power) / (upper.power - lower.power)
}

// One row per listed size, the cheapest if GoMining lists a size twice.
function readAiMiners (presets: GenerativePreset[]): AiMinerPreset[] {
  const sizes = new Map<number, AiMinerPreset>()
  for (const { power, priceUsdt, energyEfficiency } of presets) {
    const current = sizes.get(power)
    if (!current || priceUsdt < current.priceUsd) {
      sizes.set(power, { power, priceUsd: priceUsdt, wattsPerTf: energyEfficiency })
    }
  }
  return [...sizes.values()].sort((a, b) => a.power - b.power)
}

export function normalizeMarket (snapshot: GoMiningSnapshot, source: MarketData['source']): MarketData {
  const { income, presets, upgrades } = snapshot
  if (!presets.length) {
    throw new Error('GoMining miner presets are empty')
  }
  // One ladder per efficiency GoMining publishes; keep the cheapest row if a size is listed twice.
  const byEfficiency = new Map<number, Map<number, number>>()
  for (const preset of presets) {
    const sizes = byEfficiency.get(preset.energyEfficiency) ?? new Map<number, number>()
    const current = sizes.get(preset.power)
    if (current === undefined || preset.priceUsdt < current) {
      sizes.set(preset.power, preset.priceUsdt)
    }
    byEfficiency.set(preset.energyEfficiency, sizes)
  }
  const ladders: EfficiencyLadder[] = [...byEfficiency.entries()]
    .map(([efficiency, sizes]) => ({
      efficiency,
      presets: [...sizes.entries()].map(([power, priceUsd]) => ({ power, priceUsd })).sort((a, b) => a.power - b.power)
    }))
    .sort((a, b) => a.efficiency - b.efficiency)
  const reference = ladders[0]
  const { efficiency: referenceEfficiency, presets: miners } = reference

  const powerUpgradeSteps = [...upgrades.powerUpgradePriceConfig].sort((a, b) => a.toLevel - b.toLevel)
  if (!powerUpgradeSteps.some(step => step.toLevel === referenceEfficiency) || !powerUpgradeSteps.some(step => step.toLevel === EFFICIENCY_RANGE.max - 1)) {
    throw new Error('GoMining valuation steps do not cover the supported efficiency range')
  }

  const efficiencyUpgradeSteps = upgrades.energyEfficiencyUpgradePriceConfig
    .filter(step => step.toLevel >= referenceEfficiency && step.toLevel < EFFICIENCY_RANGE.max)
    .sort((a, b) => a.toLevel - b.toLevel)

  return {
    source,
    fetchedAt: snapshot.fetchedAt,
    incomeDate: income.createdAt,
    btcPriceUsd: income.btcCourseInUsd,
    rewardUsdPerThDay: income.totalIncomePerThToday,
    rewardSatPerThDay: round(income.totalIncomePerThToday / income.btcCourseInUsd * 100000000, 2),
    averageRewardUsdPerThDay: income.totalIncomePerTh === undefined ? income.totalIncomePerThToday : round(income.totalIncomePerTh / 365, 6),
    kwhPriceUsd: round(income.c1ValuePerThPerWtToday * 1000 / 24, 6),
    serviceUsdPerThDay: round(income.c2ValuePerThToday + (income.c3ValuePerThToday ?? 0) + (income.c4ValuePerThToday ?? 0), 6),
    referenceEfficiency,
    basePriceUsd: priceOnLadder(reference, 1),
    powerUpgradeSteps,
    efficiencyUpgradeSteps,
    ladders,
    miners,
    aiMiners: readAiMiners(snapshot.aiPresets ?? [])
  }
}

export const marketSnapshot: MarketData = normalizeMarket(parseSnapshot(raw), 'snapshot')
