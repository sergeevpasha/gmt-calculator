import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const { projectReinvestment } = loadModule('utils/reinvestment')

const inputs = {
  starting: { power: 100 },
  efficiency: 15,
  discount: 10,
  reinvestPercent: 50,
  intervalDays: 7,
  horizonDays: 365
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be close to ${expected}`)

test('zero reinvestment agrees with the existing miner and budget calculators', () => {
  const { nftProfitCalculator, bestOption } = useInvest(() => marketSnapshot)
  const { rewardSatPerThDay, btcPriceUsd } = marketSnapshot
  const { efficiency, discount } = inputs
  const startingCases = [
    [{ power: 100.25 }, nftProfitCalculator(efficiency, 100.25, discount, rewardSatPerThDay, btcPriceUsd)],
    [{ budget: 1000 }, bestOption(1000, btcPriceUsd, rewardSatPerThDay, discount, efficiency)]
  ]
  for (const [starting, expected] of startingCases) {
    const { miner, timeline } = projectReinvestment(marketSnapshot, { ...inputs, starting, reinvestPercent: 0, horizonDays: 730 })
    assert.equal(miner.power, expected.power)
    assert.equal(miner.price, expected.price)
    assert.equal(timeline.at(-1).day, 730)
    for (const { day, withReinvestment, withoutReinvestment } of timeline) {
      for (const scenario of [withReinvestment, withoutReinvestment]) {
        assert.equal(scenario.power, expected.power)
        assert.equal(scenario.dailyNetUsd, expected.profit)
        assert.equal(scenario.paidOutUsd, expected.profit * day)
      }
      assert.equal(withReinvestment.pendingUsd, 0)
    }
  }
})

test('a purchase uses the previous interval’s net reward and earns more from the following day', () => {
  const { miner, pricePerTh, timeline } = projectReinvestment(marketSnapshot, { ...inputs, intervalDays: 30 })
  const firstPurchase = timeline.find(row => row.day === 30).withReinvestment
  const secondCheckpoint = timeline.find(row => row.day === 90).withReinvestment
  const dailyNetPerTh = miner.profit / miner.power
  const fraction = 0.5
  const growth = 1 + dailyNetPerTh * 30 * fraction / pricePerTh
  const firstEarned = miner.profit * 30

  near(firstPurchase.power, miner.power + firstEarned * fraction / pricePerTh)
  near(firstPurchase.dailyNetUsd, firstPurchase.power * dailyNetPerTh)
  near(firstPurchase.paidOutUsd, firstEarned * (1 - fraction))
  near(secondCheckpoint.power, miner.power * growth ** 3)
  near(secondCheckpoint.paidOutUsd, firstEarned * (1 + growth + growth ** 2) * (1 - fraction))
  assert.equal(firstPurchase.pendingUsd, 0)
})

test('an incomplete interval keeps the reinvestment share pending', () => {
  const { miner, pricePerTh, timeline } = projectReinvestment(marketSnapshot, { ...inputs, reinvestPercent: 100 })
  const { withReinvestment: weekly, withoutReinvestment: baseline } = timeline.at(-1)
  const purchases = 52
  const growth = 1 + miner.profit / miner.power * inputs.intervalDays / pricePerTh
  near(weekly.power, miner.power * growth ** purchases)
  near(weekly.pendingUsd, weekly.dailyNetUsd * (inputs.horizonDays - purchases * inputs.intervalDays))
  assert.equal(weekly.paidOutUsd, 0)
  assert.equal(baseline.paidOutUsd, miner.profit * inputs.horizonDays)

  const { withReinvestment: daily } = projectReinvestment(marketSnapshot, { ...inputs, reinvestPercent: 100, intervalDays: 1 }).timeline.at(-1)
  assert.ok(daily.power > weekly.power)
  assert.equal(daily.pendingUsd, 0)
})

test('an unaffordable miner or negative net reward has no payout or reinvestment', () => {
  const noMiner = projectReinvestment(marketSnapshot, { ...inputs, starting: { budget: 1 } })
  const loss = projectReinvestment({ ...marketSnapshot, rewardSatPerThDay: 0 }, inputs)
  assert.equal(noMiner.miner.power, 0)
  assert.ok(loss.miner.profit < 0)
  for (const { miner, timeline } of [noMiner, loss]) {
    for (const { withReinvestment, withoutReinvestment } of timeline) {
      assert.equal(withReinvestment.power, miner.power)
      assert.equal(withReinvestment.dailyNetUsd, miner.profit)
      assert.equal(withReinvestment.paidOutUsd, 0)
      assert.equal(withoutReinvestment.paidOutUsd, 0)
      assert.equal(withReinvestment.pendingUsd, 0)
    }
  }
})
