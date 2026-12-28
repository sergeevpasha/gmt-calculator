import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { loadModule, root } from './load-module.mjs'

const { EFFICIENCY_RANGE, marketSnapshot, normalizeMarket, parseSnapshot } = loadModule('data/gomining')
const { estimatePaybackDays, INVESTMENT_BUDGETS, useInvest } = loadModule('composables/useInvest')
const { dailyChange, efficiencyLevels, netPerTh, rewardChanges } = loadModule('utils/rewards')
const { comparePayoutHistory, paybackRows } = loadModule('utils/worthIt')
const { lastModified, renderSitemap } = loadModule('server/utils/sitemap')
const { SITE_PAGES, SITEMAP_PAGES } = loadModule('data/pages')
const { nftProfitCalculator, bestOption, cheapestTerahash, minerPrice, priceAt, energyBonus, efficiencyUpgradeCost, upgradeOptions, publishedEfficiencies, minEfficiency, maxEfficiency, maxPower } = useInvest(() => marketSnapshot)
const round = number => Number(number.toFixed(2))
const BTC_PRICE = 78000
const REWARD = marketSnapshot.rewardSatPerThDay
const rawSnapshot = () => JSON.parse(readFileSync(resolve(root, 'data/gomining-snapshot.json'), 'utf8'))

const assertNear = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be close to ${expected}`)

function assertAccounting (result, btcPrice) {
  const gross = result.reward / 100000000 * btcPrice
  assertNear(result.profit, gross - result.powerCostC1 - result.serviceCostC2)
  // Reward protection: the miner receives the margin, or nothing when maintenance is higher.
  assert.equal(result.received, Math.max(0, result.profit))
  assert.equal(result.protected, result.profit < 0)
  // The breakeven is Infinity when a full discount leaves no efficiency protected.
  Object.entries(result).filter(([key]) => key !== 'protected' && key !== 'breakeven').forEach(([key, value]) => assert.ok(Number.isFinite(value), key))
  assert.equal(typeof result.breakeven, 'number')
}

test('every calculator input comes from the fetched snapshot, nothing is hardcoded', () => {
  assert.equal(marketSnapshot.source, 'snapshot')
  assert.equal(marketSnapshot.rewardSatPerThDay, round(marketSnapshot.rewardUsdPerThDay / marketSnapshot.btcPriceUsd * 100000000))
  assert.equal(marketSnapshot.referenceEfficiency, 12)
  assert.equal(marketSnapshot.basePriceUsd, marketSnapshot.miners.find(miner => miner.power === 1).priceUsd)
  assert.ok(marketSnapshot.powerUpgradeSteps.length > 0)
  assert.equal(minEfficiency(), EFFICIENCY_RANGE.min)
  assert.equal(maxEfficiency(), EFFICIENCY_RANGE.max)
  assert.equal(maxPower(), 5000)
  // No fitted or pinned constant may reappear in the data module.
  const source = readFileSync(resolve(root, 'data/gomining.ts'), 'utf8')
  assert.ok(!/BAND_DECAY|bandDecay/.test(source), 'a pinned decay constant is back in data/gomining.ts')
  const model = readFileSync(resolve(root, 'composables/useInvest.ts'), 'utf8')
  assert.ok(!/0\.99\d{6}/.test(model), 'a hardcoded decay literal is back in composables/useInvest.ts')
})

test('malformed API responses are rejected instead of producing zero prices', () => {
  const snapshot = rawSnapshot()
  const read = value => normalizeMarket(parseSnapshot(value), 'live')
  assert.throws(() => read({ ...snapshot, income: { ...snapshot.income, btcCourseInUsd: 0 } }))
  assert.throws(() => read({ ...snapshot, income: { ...snapshot.income, createdAt: undefined } }))
  assert.throws(() => read({ ...snapshot, presets: [] }))
  assert.throws(() => read({ ...snapshot, upgrades: { ...snapshot.upgrades, powerUpgradePriceConfig: [] } }))
  assert.equal(read(snapshot).source, 'live')
})

test('a single listing can anchor the market even without a 1 TH miner', () => {
  const market = normalizeMarket({
    ...parseSnapshot(rawSnapshot()),
    presets: [{ power: 3, energyEfficiency: 12, priceUsdt: 30.48 }]
  }, 'live')
  const { minerPrice } = useInvest(() => market)
  assert.equal(market.referenceEfficiency, 12)
  assert.equal(market.basePriceUsd, 10.16)
  assert.equal(minerPrice(1, 12), 10.16)
  assert.equal(minerPrice(3, 12), 30.48)
})

test('unusable rows are dropped and the rest of a response still reads', () => {
  const snapshot = rawSnapshot()
  const unusablePresets = [
    { power: '1', energyEfficiency: 12, priceUsdt: 5 },
    { power: 1, energyEfficiency: 0.43, priceUsdt: 23.99 },
    null
  ]
  const parsed = parseSnapshot({ ...snapshot, presets: [...snapshot.presets, ...unusablePresets] })
  assert.equal(parsed.presets.length, snapshot.presets.length)
  assert.deepEqual(normalizeMarket(parsed, 'live').ladders, marketSnapshot.ladders)
})

test('a mixed GoMining catalog still produces live Bitcoin miner prices', () => {
  const snapshot = rawSnapshot()
  const bitcoinMiners = snapshot.presets.map(preset => ({ ...preset, metaData: { type: 'general', nftType: 'miner' } }))
  const aiMiners = [1, 2, 4].map(power => ({
    power,
    energyEfficiency: 0.43,
    priceUsdt: 23.99 * power,
    metaData: { type: 'general', nftType: 'ai-miner' }
  }))
  const overlappingPreset = { ...aiMiners[0], energyEfficiency: marketSnapshot.referenceEfficiency, priceUsdt: 1 }
  const mixed = parseSnapshot({ ...snapshot, presets: [...aiMiners, overlappingPreset, ...bitcoinMiners] })
  const market = normalizeMarket(mixed, 'live')

  assert.equal(market.source, 'live')
  assert.equal(mixed.presets.length, bitcoinMiners.length)
  assert.equal(market.referenceEfficiency, marketSnapshot.referenceEfficiency)
  assert.deepEqual(market.ladders, marketSnapshot.ladders)
  assert.throws(() => normalizeMarket(parseSnapshot({ ...snapshot, presets: aiMiners }), 'live'), /GoMining miner presets are empty/)
})

test('every listed size on every published ladder costs exactly what GoMining charges', () => {
  const snapshot = rawSnapshot()
  for (const efficiency of publishedEfficiencies()) {
    const listed = snapshot.presets.filter(preset => preset.energyEfficiency === efficiency)
    assert.ok(listed.length > 0, `no listed sizes at ${efficiency} W/TH`)
    for (const preset of listed) {
      assert.equal(minerPrice(preset.power, efficiency), round(preset.priceUsdt), `${preset.power} TH at ${efficiency} W/TH`)
    }
  }
})

test('GoMining publishes more than one ladder and both are used', () => {
  assert.ok(publishedEfficiencies().length >= 2, 'expected at least two published ladders')
  assert.equal(publishedEfficiencies()[0], marketSnapshot.referenceEfficiency)
})

test('levels between two published ladders interpolate between their real prices', () => {
  const [low, high] = publishedEfficiencies()
  const power = 128
  const a = priceAt(power, low)
  const b = priceAt(power, high)
  for (let efficiency = low + 1; efficiency < high; efficiency++) {
    const price = priceAt(power, efficiency)
    assert.ok(price < a && price > b, `${efficiency} W/TH must sit between the two ladders`)
  }
  const mid = low + (high - low) / 2
  if (Number.isInteger(mid)) {
    assert.ok(Math.abs(priceAt(power, mid) - (a + b) / 2) < 0.01)
  }
})

test('sizes between listed ones interpolate along the ladder', () => {
  const two = marketSnapshot.miners.find(miner => miner.power === 2).priceUsd
  const four = marketSnapshot.miners.find(miner => miner.power === 4).priceUsd
  assert.equal(round(priceAt(3, 12)), round(two + (four - two) / 2))
})

test('energy value per TH comes from GoMinings own step table', () => {
  assert.equal(energyBonus(12), 0)
  assert.equal(round(energyBonus(20)), -10.15)
  for (let efficiency = 13; efficiency <= 20; efficiency++) {
    assert.ok(energyBonus(efficiency) < energyBonus(efficiency - 1), 'a worse efficiency must be worth less')
  }
})

test('a worse efficiency costs less up front at every size', () => {
  for (const power of [1, 16, 128, 5000]) {
    for (let efficiency = 13; efficiency <= 20; efficiency++) {
      assert.ok(minerPrice(power, efficiency) < minerPrice(power, efficiency - 1))
    }
  }
})

test('efficiency upgrade costs match GoMinings own quotes for a 128 TH miner at 20 W/TH', () => {
  // Measured in the GoMining app on 2026-09-09, upgrade dialog on miner #3876.
  const quoted = { 19: 140.8, 18: 281.6, 17: 422.4, 16: 563.2, 15: 704, 14: 1045.376, 13: 1386.752, 12: 1728.128 }
  // Both calculators use these rows. The standalone example uses a 10% maintenance discount.
  for (const discount of [0, 10]) {
    for (const { efficiency, cost } of upgradeOptions(20, 128, discount)) {
      assert.equal(cost, efficiencyUpgradeCost(20, efficiency, 128))
      assert.equal(cost, round(quoted[efficiency]), `20 -> ${efficiency} W/TH at ${discount}% discount`)
    }
  }
  assert.equal(efficiencyUpgradeCost(20, 20, 128), 0)
})

test('upgrade options list every better level with a payback', () => {
  const options = upgradeOptions(20, 128, 0)
  assert.equal(options.length, 8)
  assert.equal(options[0].efficiency, 19)
  assert.equal(options[options.length - 1].efficiency, 12)
  for (const option of options) {
    assert.ok(option.cost > 0)
    assert.ok(option.savingPerDay > 0, 'a better efficiency must save electricity')
    assert.ok(Number.isInteger(option.paybackDays) && option.paybackDays > 0)
    assert.equal(option.minerValue, minerPrice(128, option.efficiency))
  }
  // Cost and saving both grow as the target improves.
  for (let i = 1; i < options.length; i++) {
    assert.ok(options[i].cost > options[i - 1].cost)
    assert.ok(options[i].savingPerDay > options[i - 1].savingPerDay)
  }
  // A miner already at the best level has nothing to upgrade to.
  assert.equal(upgradeOptions(12, 128, 0).length, 0)
})

test('each watt saved by a 1 TH miner earns $0.0012 per day at $0.05/kWh', () => {
  const options = upgradeOptions(20, 1, 0)
  assert.deepEqual(Array.from(options, row => [row.efficiency, row.cost, row.savingPerDay, row.paybackDays]), [
    [19, 1.1, 0.0012, 917],
    [18, 2.2, 0.0024, 917],
    [17, 3.3, 0.0036, 917],
    [16, 4.4, 0.0048, 917],
    [15, 5.5, 0.006, 917],
    [14, 8.17, 0.0072, 1135],
    [13, 10.83, 0.0084, 1290],
    [12, 13.5, 0.0096, 1407]
  ])
})

test('upgrade payback uses the full discounted electricity saving and the quoted price', () => {
  for (const [from, power, discount, target, cost, saving, days] of [
    [15, 1, 10, 14, 2.67, 0.00108, 2473],
    [20, 100, 20, 12, 1350.10, 0.768, 1758],
    [20, 128, 10, 19, 140.80, 0.13824, 1019]
  ]) {
    const option = upgradeOptions(from, power, discount).find(row => row.efficiency === target)
    assert.equal(option.cost, cost)
    assert.equal(option.savingPerDay, saving)
    assert.equal(option.paybackDays, days)
    assert.equal(option.minerValue, minerPrice(power, target))
  }
})

test('an exact day repays the upgrade, while a slightly smaller saving needs another day', () => {
  // In binary floating point 32.67 / 0.018 is 1815.0000000000002.
  const option = upgradeOptions(20, 4, 37.5).find(row => row.efficiency === 14)
  assert.equal(option.cost, 32.67)
  assert.equal(option.savingPerDay, 0.018)
  assert.equal(option.paybackDays, 1815)
  assert.equal(upgradeOptions(20, 4, 37.50000000000001).find(row => row.efficiency === 14).paybackDays, 1816)
})

test('upgrade savings track the electricity rate and disappear with free electricity', () => {
  const market = { ...marketSnapshot, kwhPriceUsd: 0.0625 }
  const { upgradeOptions } = useInvest(() => market)
  const first = upgradeOptions(20, 1, 0)[0]
  assert.equal(first.savingPerDay, 0.0015)
  assert.equal(first.paybackDays, 734)
  for (const option of upgradeOptions(20, 128, 100)) {
    assert.equal(option.savingPerDay, 0)
    assert.equal(option.paybackDays, null)
  }
})

test('daily fees follow the live electricity and service rates', () => {
  const result = nftProfitCalculator(15, 100, 0, REWARD, BTC_PRICE)
  assert.equal(result.powerCostC1, marketSnapshot.kwhPriceUsd * 24 * 15 / 1000 * 100)
  assert.equal(result.serviceCostC2, marketSnapshot.serviceUsdPerThDay * 100)
  assertAccounting(result, BTC_PRICE)
})

test('investment results reconcile with rewards, fees, ROI, and the budget', () => {
  for (const efficiency of [0, 12, 15, 17, 20]) {
    const result = bestOption(1000, BTC_PRICE, REWARD, 10, efficiency)
    assertAccounting(result, BTC_PRICE)
    assert.ok(result.price <= 1000)
    assert.ok(result.efficiency >= EFFICIENCY_RANGE.min && result.efficiency <= EFFICIENCY_RANGE.max)
    assert.ok(efficiency === 0 || result.efficiency === efficiency)
    assert.ok(Math.abs(result.rateOfInvestment - result.profit * 365 / 1000 * 100) < 0.011)
  }
})

test('comparing every efficiency is at least as profitable as fixing one', () => {
  const best = bestOption(2500, BTC_PRICE, REWARD, 10, 0).profit
  for (let efficiency = EFFICIENCY_RANGE.min; efficiency <= EFFICIENCY_RANGE.max; efficiency++) {
    assert.ok(best >= bestOption(2500, BTC_PRICE, REWARD, 10, efficiency).profit)
  }
})

test('unprofitable scenarios report the actual loss', () => {
  const result = bestOption(1000, 10000, REWARD, 10, 0)
  assert.ok(result.profit < 0)
  assert.ok(result.rateOfInvestment < 0)
  assertAccounting(result, 10000)
})

test('budgets below the first TH price do not fabricate a free miner', () => {
  const result = bestOption(1, BTC_PRICE, REWARD, 10, 0)
  assert.equal(result.power, 0)
  assert.equal(result.reward, 0)
  assert.equal(result.price, 0)
  assert.equal(result.profit, 0)
  assert.equal(result.rateOfInvestment, 0)
})

test('the 1 TH price quoted for a small budget is where the search starts buying', () => {
  const choices = [0, ...Array.from({ length: EFFICIENCY_RANGE.max - EFFICIENCY_RANGE.min + 1 }, (_, index) => EFFICIENCY_RANGE.min + index)]
  for (const efficiency of choices) {
    const cheapest = cheapestTerahash(efficiency)
    assert.ok(efficiency === 0 || cheapest.efficiency === efficiency, `${efficiency} W/TH must quote its own price`)
    assert.equal(cheapest.price, minerPrice(1, cheapest.efficiency))
    assert.equal(bestOption(cheapest.price - 0.01, BTC_PRICE, REWARD, 10, efficiency).power, 0)
    assert.equal(bestOption(cheapest.price, BTC_PRICE, REWARD, 10, efficiency).power, 1)
  }
})

test('a full maintenance discount removes both operating fees', () => {
  const result = nftProfitCalculator(12, 50, 100, REWARD, BTC_PRICE)
  assert.equal(result.powerCostC1, 0)
  assert.equal(result.serviceCostC2, 0)
  assertAccounting(result, BTC_PRICE)
})

test('zero mining rewards still account for operating costs', () => {
  const result = nftProfitCalculator(15, 25, 10, 0, BTC_PRICE)
  assert.equal(result.reward, 0)
  assert.ok(result.profit < 0)
  assertAccounting(result, BTC_PRICE)
})

test('large budgets respect the largest GoMining size and return finite values', () => {
  const result = bestOption(1000000, BTC_PRICE, REWARD, 10, 0)
  assert.equal(result.power, 5000)
  assertAccounting(result, BTC_PRICE)
})

// A recorded day as the cron stores it, with only the reward varying.
const recorded = (date, rewardSatPerThDay, btcPriceUsd = 80000) => ({
  date,
  rewardSatPerThDay,
  rewardUsdPerThDay: rewardSatPerThDay / 100000000 * btcPriceUsd,
  btcPriceUsd,
  kwhPriceUsd: 0.05,
  serviceUsdPerThDay: 0.0089
})

test('missing December 12 comparison dates stay unavailable across a gap in payout history', () => {
  const points = [
    recorded('2026-09-10', 49.36, 78112.80),
    recorded('2026-09-13', 49.28, 77303.40),
    recorded('2026-11-06', 42.62, 76313.84),
    recorded('2026-12-08', 43.58, 46933.54),
    recorded('2026-12-12', 43.67, 47357.16)
  ]
  const [week, month, quarter, all] = rewardChanges(points)
  assert.equal(week.targetDate, '2026-12-05')
  assert.equal(month.targetDate, '2026-11-12')
  for (const change of [week, month]) {
    assert.equal(change.from, undefined)
    assert.equal(change.satChange, undefined)
    assert.equal(change.usdChange, undefined)
  }
  assert.equal(quarter.targetDate, '2026-09-13')
  assert.equal(quarter.from, points[1])
  assert.equal((quarter.satChange * 100).toFixed(1), '-11.4')
  assert.equal((quarter.usdChange * 100).toFixed(1), '-45.7')
  assert.equal(all.targetDate, '2026-09-10')
  assert.equal(all.from, points[0])
  assert.equal((all.satChange * 100).toFixed(1), '-11.5')
  assert.equal((all.usdChange * 100).toFixed(1), '-46.4')
})

test('the daily change splits the latest payout move into network, Bitcoin price and service fee parts', () => {
  const previous = { ...recorded('2026-12-15', 44, 90000), serviceUsdPerThDay: 0.0089 }
  const latest = { ...recorded('2026-12-16', 42.5, 86000), serviceUsdPerThDay: 0.0091 }
  const change = dailyChange([recorded('2026-12-14', 45), previous, latest])
  assert.equal(change.previous, previous)
  assert.equal(change.latest, latest)
  assert.equal(change.gap, undefined)
  assertNear(change.satChange, -1.5)
  assertNear(change.usdChange, latest.rewardUsdPerThDay - previous.rewardUsdPerThDay)
  // 1.5 fewer sats at the earlier $90,000 rate, then the rate falling $4,000 on the remaining 42.5 sats.
  assertNear(change.networkUsd, -1.5 / 100000000 * 90000)
  assertNear(change.priceUsd, 42.5 / 100000000 * -4000)
  assertNear(change.networkUsd + change.priceUsd, change.usdChange)
  // A higher service fee leaves each TH that much less.
  assertNear(change.serviceUsd, -0.0002)
  assert.equal(change.kwhChange, 0)
  assertNear(change.satRelative, -1.5 / 44)
  assert.equal(change.negligible, false)
})

test('the parts add up to the recorded USD change even though the stored sat figure is rounded', () => {
  const point = (date, usd, btc) => ({ date, rewardUsdPerThDay: usd, rewardSatPerThDay: round(usd / btc * 100000000), btcPriceUsd: btc, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 })
  const change = dailyChange([point('2026-12-15', 0.0412345, 87123.45), point('2026-12-16', 0.0398765, 85432.1)])
  assertNear(change.networkUsd + change.priceUsd, change.usdChange)
})

test('the daily change names the gap when the day before has no recorded payout', () => {
  const change = dailyChange([recorded('2026-12-12', 44), recorded('2026-12-15', 43)])
  assert.equal(change.previous.date, '2026-12-12')
  assert.deepEqual({ ...change.gap }, { start: '2026-12-13', end: '2026-12-14' })
  assert.deepEqual({ ...dailyChange([recorded('2026-12-13', 44), recorded('2026-12-15', 43)]).gap }, { start: '2026-12-14', end: '2026-12-14' })
})

test('the daily change has nothing to compare with one recorded day and calls tiny moves negligible', () => {
  assert.equal(dailyChange([]), undefined)
  const only = dailyChange([recorded('2026-12-16', 43)])
  assert.equal(only.latest.date, '2026-12-16')
  assert.equal(only.previous, undefined)
  assert.equal(only.satChange, undefined)

  assert.equal(dailyChange([recorded('2026-12-15', 43.00), recorded('2026-12-16', 43.01)]).negligible, true)
  assert.equal(dailyChange([recorded('2026-12-15', 43), recorded('2026-12-16', 43.1)]).negligible, false)
  // The December 17 payout: the sats barely moved, the BTC rate did, so only the network part is negligible.
  const dec17 = dailyChange([recorded('2026-12-16', 46.86, 44416.44), recorded('2026-12-17', 46.87, 44751.73)])
  assert.equal(dec17.negligible, false)
  assert.equal(dec17.networkNegligible, true)
  assert.equal(dec17.priceNegligible, false)
  // The same payout with a different fee or electricity price is still explained.
  const feeMoved = { ...recorded('2026-12-16', 43), serviceUsdPerThDay: 0.0095 }
  assert.equal(dailyChange([recorded('2026-12-15', 43), feeMoved]).negligible, false)
  const powerMoved = { ...recorded('2026-12-16', 43), kwhPriceUsd: 0.051 }
  assert.equal(dailyChange([recorded('2026-12-15', 43), powerMoved]).negligible, false)
})

test('reward changes use exact dates in sat and USD and keep dates before the archive', () => {
  const points = [
    recorded('2026-09-10', 50),
    recorded('2026-10-07', 45),
    recorded('2026-10-30', 48),
    recorded('2026-11-06', 40, 100000)
  ]
  const [week, month, quarter, all] = rewardChanges(points)
  assert.equal(week.days, 7)
  assert.equal(week.targetDate, '2026-10-30')
  assert.equal(week.from.date, '2026-10-30')
  assert.equal(round(week.satChange * 100), round((40 - 48) / 48 * 100))
  // The USD figure moves with the BTC rate as well: 40 sat at $100k is worth more than 48 sat at $80k.
  assert.ok(week.usdChange > 0)
  assert.equal(month.targetDate, '2026-10-07')
  assert.equal(month.from, points[1])
  assertNear(month.satChange, (40 - 45) / 45)
  assertNear(month.usdChange, (0.04 - 0.036) / 0.036)
  assert.equal(quarter.targetDate, '2026-08-08')
  assert.equal(quarter.from, undefined)
  assert.equal(quarter.satChange, undefined)
  assert.equal(all.days, null)
  assert.equal(all.from.date, '2026-09-10')
  assert.equal(round(all.satChange * 100), -20)
  // One recorded day has nothing to compare with, and an empty series has no rows at all.
  assert.ok(rewardChanges([recorded('2026-11-06', 40)]).every(change => change.from === undefined))
  assert.equal(rewardChanges([]).length, 0)
})

test('net per TH uses the same accounting as the calculators, at every supported efficiency', () => {
  const day = recorded('2026-11-06', REWARD, BTC_PRICE)
  const levels = efficiencyLevels(EFFICIENCY_RANGE)
  assert.deepEqual([...levels], [12, 13, 14, 15, 16, 17, 18, 19, 20])
  for (const efficiency of levels) {
    const net = netPerTh(day, efficiency)
    // A 1 TH miner with no discount, through the calculator's own function, at that day's rates.
    const calculator = nftProfitCalculator(efficiency, 1, 0, REWARD, BTC_PRICE)
    assertNear(net.netUsd, calculator.profit)
    assert.equal(net.electricityUsd, calculator.powerCostC1)
    assertNear(net.netSat, net.netUsd / BTC_PRICE * 100000000)
  }
  // Less efficient miners net less, and the electricity grows by the same step for each W/TH.
  const nets = levels.map(efficiency => netPerTh(day, efficiency).netUsd)
  nets.slice(1).forEach((net, index) => assert.ok(net < nets[index]))
})

test('each guide estimate uses the largest affordable miner and matches the NFT calculator payback', () => {
  const rows = paybackRows(marketSnapshot)
  assert.deepEqual([...rows.map(row => row.efficiency)], [...efficiencyLevels(EFFICIENCY_RANGE)])
  for (const { efficiency, estimates } of rows) {
    assert.equal(estimates.length, INVESTMENT_BUDGETS.length)
    estimates.forEach(({ power, price, days }, index) => {
      const nft = nftProfitCalculator(efficiency, power, 0, marketSnapshot.rewardSatPerThDay, marketSnapshot.btcPriceUsd)
      assert.equal(price, nft.price)
      assert.ok(price <= INVESTMENT_BUDGETS[index])
      assert.ok(minerPrice(power + 1, efficiency) > INVESTMENT_BUDGETS[index])
      assert.equal(days, estimatePaybackDays(nft.price, nft.profit))
    })
  }
  const reviewedExample = rows.find(row => row.efficiency === 14).estimates[0]
  assert.equal(reviewedExample.power, 33)
  assert.equal(reviewedExample.price, 499.07)
  assert.equal(reviewedExample.days, 1142)
})

test('sub-cent margins agree near break-even and the guide floors payouts at zero', () => {
  const btcPriceUsd = 100000
  const efficiency = EFFICIENCY_RANGE.min
  const breakEvenUsd = marketSnapshot.kwhPriceUsd * 24 * efficiency / 1000 + marketSnapshot.serviceUsdPerThDay
  const breakEvenSat = breakEvenUsd / btcPriceUsd * 100000000
  for (const delta of [-0.01, 0, 0.01]) {
    const rewardSatPerThDay = breakEvenSat + delta
    const rewardUsdPerThDay = rewardSatPerThDay / 100000000 * btcPriceUsd
    const market = { ...marketSnapshot, btcPriceUsd, rewardSatPerThDay, rewardUsdPerThDay }
    const rows = paybackRows(market)
    const { power, price, days } = rows[0].estimates[1]
    const nft = useInvest(() => market).nftProfitCalculator(efficiency, power, 0, rewardSatPerThDay, btcPriceUsd)
    assert.equal(power, 54)
    assert.ok(Math.abs(nft.profit) < 0.01)
    assert.equal(Math.sign(nft.profit), Math.sign(delta))
    assert.equal(days, estimatePaybackDays(price, nft.profit))
    if (delta > 0) {
      assertNear(nft.profit, delta / 100000000 * btcPriceUsd * power)
      assert.equal(days, Math.ceil(price / (delta / 100000000 * btcPriceUsd * power)))
      assert.ok(rows[0].netPayoutUsd > 0)
    } else {
      assert.ok(rows.every(row => row.netPayoutUsd === 0 && row.estimates.every(estimate => estimate.days === null)))
    }
  }
})

test('decimal break-even has zero profit and no payback in the NFT calculator and guide', () => {
  const btcPriceUsd = 100000
  const power = 33
  const market = { ...marketSnapshot, btcPriceUsd, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }
  const { nftProfitCalculator } = useInvest(() => market)

  for (const { efficiency, discount, reward } of [
    { efficiency: 14, discount: 0, reward: 25.70 },
    { efficiency: 20, discount: 90, reward: 3.29 }
  ]) {
    const { price, profit } = nftProfitCalculator(efficiency, power, discount, reward, btcPriceUsd)
    assert.equal(profit, 0)
    assert.equal(estimatePaybackDays(price, profit), null)

    for (const delta of [-0.01, 0.01, -1e-14, 1e-14]) {
      const nearby = nftProfitCalculator(efficiency, power, discount, reward + delta, btcPriceUsd)
      assert.equal(Math.sign(nearby.profit), Math.sign(delta))
      assert.ok(Math.abs(nearby.profit) < 0.01)
    }
  }

  const guideMarket = { ...market, rewardSatPerThDay: 25.70 }
  const row = paybackRows(guideMarket).find(row => row.efficiency === 14)
  assert.equal(row.netPayoutUsd, 0)
  assert.equal(row.estimates[0].power, power)
  assert.equal(row.estimates[0].days, null)
  assert.ok(row.estimates.every(estimate => estimate.days === null))
})

test('the payback page compares the endpoints and identifies missing UTC dates inside and after the archive', () => {
  const points = [
    recorded('2026-11-01', 50, 80000), recorded('2026-11-02', 49),
    recorded('2026-11-04', 44), recorded('2026-11-07', 42, 76000)
  ]
  const market = { ...marketSnapshot, incomeDate: '2026-12-07T03:00:00Z', rewardSatPerThDay: 40, rewardUsdPerThDay: 0.02 }
  const trend = comparePayoutHistory(points, market)
  assert.equal(trend.latest.date, '2026-12-07')
  assert.equal(trend.recordedThrough, points[3])
  assert.deepEqual([...trend.archiveGaps].map(({ start, end }) => [start, end]), [
    ['2026-11-03', '2026-11-03'], ['2026-11-05', '2026-11-06']
  ])
  assert.equal(trend.afterArchiveGap.start, '2026-11-08')
  assert.equal(trend.afterArchiveGap.end, '2026-12-06')
  assert.equal(trend.change.from, points[0])
  assert.equal(trend.change.satChange, -0.2)
  assert.equal(trend.change.usdChange, -0.5)
  assert.equal(comparePayoutHistory([], market).change, undefined)
  assert.equal(comparePayoutHistory(points, marketSnapshot).latest, points[3])
  assert.equal(comparePayoutHistory(points, { ...market, incomeDate: '2026-11-08T03:00:00Z' }).afterArchiveGap, undefined)
})

test('the sitemap lists every page once, dated by the build or the latest market reading', () => {
  const xml = renderSitemap({ siteUrl: 'https://gmt.guru', pages: SITEMAP_PAGES, builtAt: '2026-12-01T10:00:00.000Z', latestPayout: '2026-12-07', latestPrice: '2026-12-08' })
  for (const page of SITEMAP_PAGES) {
    assert.equal(xml.split(`<loc>https://gmt.guru${page.path}</loc>`).length, 2, `${page.path} is listed once`)
  }
  assert.equal(xml.match(/<url>/g).length, SITEMAP_PAGES.length)
  assert.ok(xml.includes('<loc>https://gmt.guru/</loc>\n    <lastmod>2026-12-01</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/upgrade-calculator</loc>\n    <lastmod>2026-12-01</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/rewards</loc>\n    <lastmod>2026-12-07</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/de/</loc>\n    <lastmod>2026-12-01</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/de/rewards</loc>\n    <lastmod>2026-12-07</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/price-per-th</loc>\n    <lastmod>2026-12-08</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/maintenance-fee-calculator</loc>\n    <lastmod>2026-12-07</lastmod>'))
  assert.ok(xml.includes('<loc>https://gmt.guru/reinvestment-calculator</loc>\n    <lastmod>2026-12-07</lastmod>'))
  const payoutPage = SITE_PAGES.find(page => page.changesWith === 'payout')
  // A deploy newer than the payout dates the page by the deploy, and without a payout the build stands.
  assert.equal(lastModified(payoutPage, '2026-12-08T01:00:00.000Z', '2026-12-07'), '2026-12-08')
  assert.equal(lastModified(payoutPage, '2026-12-01T01:00:00.000Z'), '2026-12-01')
})
