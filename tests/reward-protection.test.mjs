import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { estimatePaybackDays, useInvest } = loadModule('composables/useInvest')
const { addedUsd, breakevenEfficiency, isProtected, protectedPaybackDays, receivedUsd, receivesMore } = loadModule('utils/rewardProtection')
const { netPerTh } = loadModule('utils/rewards')
const { minerDay, minerPayouts } = loadModule('utils/savedMiner')

// GoMining's payout recorded on December 28, 2026, read from gmt.guru's /api/market/history: 49.08 sat per TH at
// GoMining's BTC rate of $49,237.56, $0.05 per kWh and a $0.0089 service fee per TH.
const DECEMBER_28 = {
  date: '2026-12-28',
  rewardUsdPerThDay: 0.02416783710390476,
  rewardSatPerThDay: 49.08,
  btcPriceUsd: 49237.55765366,
  kwhPriceUsd: 0.05,
  serviceUsdPerThDay: 0.0089
}
const market = { ...marketSnapshot, ...DECEMBER_28, incomeDate: '2026-12-28T01:57:44.902Z' }
const { nftProfitCalculator, upgradeOptions, bestOption } = useInvest(() => market)
const homepage = (efficiency, power, discount) => nftProfitCalculator(efficiency, power, discount, market.rewardSatPerThDay, market.btcPriceUsd)
const fixed = (value, digits) => Number(value.toFixed(digits))
// The upgrade calculator's NY2027 code, 25% off every efficiency upgrade (data/offers.ts).
const NY2027 = 25

test('a protected day is received as zero and only the margin keeps the shortfall', () => {
  assert.equal(receivedUsd(-0.8734), 0)
  assert.equal(receivedUsd(0.5526), 0.5526)
  assert.equal(receivedUsd(0), 0)
  assert.equal(isProtected(-0.0001), true)
  assert.equal(isProtected(0), false)
  assert.equal(addedUsd(-0.5, -0.1), 0)
  assert.equal(addedUsd(-0.5, 0.2), 0.2)
  assert.equal(addedUsd(0.1, 0.3), 0.3 - 0.1)
  assert.equal(protectedPaybackDays(82.5, 0), null)
  assert.equal(protectedPaybackDays(0, 1), null)
  assert.equal(protectedPaybackDays(10, 4), 3)
})

test('breakeven W/TH at the December 28 payout: 12.72 with no discount, 14.96 at 10% off, 17.76 at 20% off', () => {
  const at = discount => breakevenEfficiency({ rewardUsdPerTh: DECEMBER_28.rewardUsdPerThDay, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089, discount })
  assert.equal(fixed(at(0), 2), 12.72)
  assert.equal(fixed(at(10), 2), 14.96)
  assert.equal(fixed(at(20), 2), 17.76)
  assert.equal(at(100), Infinity)
  assert.ok(breakevenEfficiency({ rewardUsdPerTh: 0.005, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089, discount: 0 }) < 0, 'even the service fee is higher')
  // Maintenance equals the reward exactly at the breakeven.
  const efficiency = at(10)
  const maintenance = (0.05 * 24 * efficiency / 1000 + 0.0089) * 0.9
  assert.ok(Math.abs(maintenance - DECEMBER_28.rewardUsdPerThDay) < 1e-12)
})

test('homepage: 100 TH at 20 W/TH with no discount receives $0.00 at 0% ROI with no payback', () => {
  const miner = homepage(20, 100, 0)
  assert.equal(fixed(miner.profit, 4), -0.8734)
  assert.equal(fixed(miner.profit * 30, 2), -26.2)
  // The protection-off ROI the page showed before (−39.5% at the live miner price of December 28).
  assert.equal(miner.rateOfInvestment, fixed(365 * miner.profit / miner.price * 100, 2))
  assert.ok(miner.rateOfInvestment < 0)
  assert.equal(miner.protected, true)
  assert.equal(miner.received, 0)
  assert.equal(miner.receivedRateOfInvestment, 0)
  assert.equal(estimatePaybackDays(miner.price, miner.received), null)
  assert.equal(fixed(miner.breakeven, 2), 12.72)
})

test('homepage: 100 TH at 12 W/TH with 20% off earns $0.5526 a day either way, and the link example is protected', () => {
  const miner = homepage(12, 100, 20)
  assert.equal(miner.protected, false)
  assert.equal(miner.received, miner.profit)
  assert.equal(fixed(miner.received, 4), 0.5526)
  assert.equal(fixed(miner.received * 30, 2), 16.58)
  assert.equal(miner.receivedRateOfInvestment, miner.rateOfInvestment)

  const linked = homepage(15, 48, 10)
  assert.equal(linked.protected, true)
  assert.equal(fixed(linked.profit, 4), -0.0021)
  assert.equal(linked.received, 0)
})

test('upgrade calculator: 100 TH at 20 W/TH with 20% off and NY2027 matches the worked examples', () => {
  const expected = {
    19: [82.5, 0, null],
    18: [165, 0, null],
    17: [247.5, 0.07258, 3411],
    16: [330, 0.16858, 1958],
    15: [412.5, 0.26458, 1560],
    14: [612.53, 0.36058, 1699],
    13: [812.55, 0.45658, 1780],
    12: [1012.58, 0.55258, 1833]
  }
  const options = upgradeOptions(20, 100, 20, NY2027)
  assert.equal(options.map(option => option.efficiency).join(), '19,18,17,16,15,14,13,12')
  for (const option of options) {
    const [cost, added, days] = expected[option.efficiency]
    assert.equal(option.cost, cost, `${option.efficiency} W/TH cost`)
    assert.equal(fixed(option.addedPerDay, 5), added, `${option.efficiency} W/TH adds`)
    assert.equal(option.paybackDays, days, `${option.efficiency} W/TH payback`)
    // The fee saving stays $0.096 a day per W/TH, and its payback is the protection-off figure.
    assert.equal(fixed(option.savingPerDay, 6), fixed(0.096 * (20 - option.efficiency), 6))
    assert.equal(option.feePaybackDays, Math.ceil(cost / option.savingPerDay - 1e-9))
    assert.equal(option.protectedAfter, added === 0)
  }
  assert.equal(options.find(option => option.efficiency === 19).feePaybackDays, 860)
  assert.equal(options.find(option => option.efficiency === 12).feePaybackDays, 1319)
})

test('upgrade calculator without the code: same additions, list prices, longer payback', () => {
  const options = upgradeOptions(20, 100, 20)
  const at = efficiency => options.find(option => option.efficiency === efficiency)
  assert.equal(at(19).cost, 110)
  assert.equal(at(19).paybackDays, null)
  assert.equal(at(18).paybackDays, null)
  assert.equal(at(17).cost, 330)
  assert.equal(at(17).paybackDays, Math.ceil(330 / at(17).addedPerDay))
  assert.equal(at(17).paybackDays, 4547)
  assert.equal(at(12).cost, 1350.1)
  assert.equal(at(12).paybackDays, 2444)
})

test('a miner that earns before and after an upgrade gains exactly the fee saving', () => {
  for (const option of upgradeOptions(15, 100, 20, NY2027)) {
    assert.equal(option.addedPerDay, option.savingPerDay)
    assert.equal(option.paybackDays, option.feePaybackDays)
  }
})

test('the homepage upgrade table prices what upgrades add at the payout on screen', () => {
  const lowPayout = upgradeOptions(15, 100, 0, 0, { satoshiReward: 10, btcPrice: market.btcPriceUsd })
  assert.ok(lowPayout.every(option => option.addedPerDay === 0 && option.paybackDays === null))
  const highPayout = upgradeOptions(15, 100, 0, 0, { satoshiReward: 1000, btcPrice: market.btcPriceUsd })
  assert.ok(highPayout.every(option => option.addedPerDay === option.savingPerDay))
})

test('the best miner for a budget never prefers a less efficient one when several floor to zero', () => {
  // Every miner is protected at 20 sat per TH, so each one receives zero; the ranking falls back to the margin.
  for (const discount of [0, 10, 20]) {
    const best = bestOption(1000, market.btcPriceUsd, 20, discount, 0)
    assert.equal(best.received, 0)
    assert.equal(best.efficiency, 12)
  }
  assert.equal(receivesMore({ margin: -1, price: 10 }, { margin: -2, price: 5 }), true)
  assert.equal(receivesMore({ margin: 0.5, price: 10 }, { margin: 0.5, price: 5 }), false)
  assert.equal(receivesMore({ margin: 0.1, price: 50 }, { margin: -5, price: 1 }), true)
})

test('rewards table: one TH with no discount nets $0.0009 at 12 W/TH; 13 to 20 W/TH receive 0 sat with their shortfall', () => {
  const twelve = netPerTh(DECEMBER_28, 12)
  assert.equal(fixed(twelve.netUsd, 4), 0.0009)
  assert.equal(fixed(twelve.netSat, 1), 1.8)
  assert.equal(twelve.receivedSat, twelve.netSat)
  assert.equal(twelve.protected, false)
  for (let efficiency = 13; efficiency <= 20; efficiency++) {
    const row = netPerTh(DECEMBER_28, efficiency)
    assert.equal(row.protected, true)
    assert.equal(row.receivedUsd, 0)
    assert.equal(row.receivedSat, 0)
    assert.ok(row.netUsd < 0)
  }
  assert.equal(fixed(netPerTh(DECEMBER_28, 13).netUsd, 4), -0.0003)
  assert.equal(fixed(netPerTh(DECEMBER_28, 20).netUsd, 4), -0.0087)
})

test('the returning view compares received payouts, so two protected days change by zero', () => {
  const miner = { efficiency: 20, power: 100, discount: 0 }
  const day = minerDay(DECEMBER_28, miner, market)
  assert.equal(day.received, 0)
  assert.equal(fixed(day.profit, 4), -0.8734)
  const earlier = { ...DECEMBER_28, date: '2026-12-27', rewardSatPerThDay: 50, rewardUsdPerThDay: 50 * DECEMBER_28.btcPriceUsd / 1e8 }
  const payouts = minerPayouts([earlier, DECEMBER_28], miner, market)
  assert.equal(payouts.change, 0)
  assert.equal(payouts.relative, undefined)
  // One crossing the breakeven changes by what it now receives.
  const crossing = minerPayouts([DECEMBER_28, { ...DECEMBER_28, date: '2026-12-29', rewardSatPerThDay: 80, rewardUsdPerThDay: 80 * DECEMBER_28.btcPriceUsd / 1e8 }], miner, market)
  assert.equal(crossing.change, crossing.latest.received)
  assert.ok(crossing.change > 0)
})
