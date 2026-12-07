import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const { estimateLockVotes, estimateMaintenance, estimateVip } = loadModule('utils/maintenance')

const defaults = {
  efficiency: 15,
  tokenPayment: false,
  coveredDays: 0,
  streakDays: 0,
  vipPercent: 0,
  miningModePercent: 0,
  platinumPlus: false,
  avatar: 'none'
}

const estimate = (overrides = {}, rates = marketSnapshot) =>
  estimateMaintenance(rates, { ...defaults, ...overrides })
const roundedUsd = value => Number(value.toFixed(2))

test('maintenance electricity and service match the existing calculators at the same rates', () => {
  const markets = [marketSnapshot, {
    ...marketSnapshot,
    kwhPriceUsd: 0.073,
    serviceUsdPerThDay: 0.00745
  }]
  for (const market of markets) {
    const { nftProfitCalculator, bestOption } = useInvest(() => market)
    for (const efficiency of [12, 15, 20]) {
      for (const discount of [0, 7.3, 100]) {
        const fees = estimate({ efficiency, vipPercent: discount }, market)
        assert.equal(fees.electricity, market.kwhPriceUsd * 24 * efficiency / 1000)
        assert.equal(fees.service, market.serviceUsdPerThDay)
        const nft = nftProfitCalculator(efficiency, 128, discount, market.rewardSatPerThDay, market.btcPriceUsd)
        const investment = bestOption(100, market.btcPriceUsd, market.rewardSatPerThDay, discount, efficiency)
        for (const result of [nft, investment]) {
          assert.equal(roundedUsd(fees.netElectricity * result.power), result.powerCostC1)
          assert.equal(roundedUsd(fees.netService * result.power), result.serviceCostC2)
        }
      }
    }
  }
})

test('the token discount requires payment in tokens and advances at each 18-day boundary', () => {
  assert.equal(estimate({ coveredDays: 360 }).discounts.token, 0)
  for (let percent = 1; percent <= 20; percent++) {
    const boundary = percent * 18
    assert.equal(estimate({ tokenPayment: true, coveredDays: boundary - 0.01 }).discounts.token, percent - 1)
    assert.equal(estimate({ tokenPayment: true, coveredDays: boundary }).discounts.token, percent)
  }
  assert.equal(estimate({ tokenPayment: true, coveredDays: 500 }).discounts.token, 20)
})

test('the Service streak is capped at 3% and a Human replaces the streak with the maximum', () => {
  assert.equal(estimate({ streakDays: 0 }).discounts.streak, 0)
  assert.equal(estimate({ streakDays: 4 }).discounts.streak, 1.2)
  assert.equal(estimate({ streakDays: 10 }).discounts.streak, 3)
  assert.equal(estimate({ streakDays: 15 }).discounts.streak, 3)
  assert.equal(estimate({ streakDays: 4, avatar: 'human' }).discounts.streak, 3)
})

test('remaining lock time maps to VIP thresholds, preserving a higher account tier', () => {
  assert.equal(estimateLockVotes(1000, 0), 0)
  assert.equal(estimateLockVotes(1000, 4), 1000)
  const votes = estimateLockVotes(1000, 1)
  assert.equal(votes, 250)
  assert.equal(estimateVip(0, votes - 0.01, 'none').tier.percent, null)
  assert.equal(estimateVip(0, votes, 'none').tier.name, 'Silver II')
  assert.equal(estimateVip(0, votes, 'none').tier.percent, 0.9)
  const higher = estimateVip(5, votes, 'luminar')
  assert.equal(higher.lockTier.name, 'Silver II')
  assert.equal(higher.tier.name, 'Gold II')
  assert.equal(higher.luminarApplied, true)
  const elite = estimateVip(0, 10000000, 'luminar')
  assert.equal(elite.tier.name, 'Elite')
  assert.equal(elite.luminarApplied, false)
})

test('Platinum+ fills the difference up to Platinum I and preserves any higher VIP rate', () => {
  const boosted = estimate({ vipPercent: 1.5, platinumPlus: true }).discounts
  assert.equal(boosted.vip + boosted.platinumPlus, 2.1)
  assert.equal(estimate({ vipPercent: 2.1, platinumPlus: true }).discounts.platinumPlus, 0)
  assert.equal(estimate({ vipPercent: 3.6, platinumPlus: true }).discounts.platinumPlus, 0)
})

test('Cryptile applies only above its 20 W/TH floor and each saving reconciles with net fees', () => {
  assert.equal(estimate({ avatar: 'cryptile', efficiency: 19 }).effectiveEfficiency, 19)
  assert.equal(estimate({ avatar: 'cryptile', efficiency: 20 }).cryptileSaving, 0)
  assert.equal(estimate({ avatar: 'cryptile', efficiency: 20.5 }).effectiveEfficiency, 20)
  const fees = estimate({
    efficiency: 22,
    avatar: 'cryptile',
    tokenPayment: true,
    coveredDays: 72,
    streakDays: 4,
    vipPercent: 0.6,
    miningModePercent: 1.45
  })
  assert.equal(fees.effectiveEfficiency, 21)
  const combinedPercent = 4 + 1.2 + 0.6 + 1.45
  const totalSaved = fees.cryptileSaving + fees.discountBasis * combinedPercent / 100
  for (const days of [1, 30, 365]) {
    const multiplier = 100 * days
    const before = (fees.electricity + fees.service) * multiplier
    const after = (fees.netElectricity + fees.netService) * multiplier
    assert.ok(Math.abs(before - after - totalSaved * multiplier) < 1e-9)
  }
  assert.equal(estimate({ streakDays: 10, miningModePercent: 98 }), null)
})
