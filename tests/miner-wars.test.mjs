import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { DAY_MS } = loadModule('utils/lock')
const { CYCLE_DAYS, SWITCH_DAYS, cycleStart, cycleDays, settledAt, settledCycles, recordDate, miningModeDay, miningModeCycle, compareModes, switchCost } = loadModule('utils/minerWars')

const at = iso => Date.parse(iso)
const SATS = 100000000

// The payouts gmt.guru recorded for the December 15 to 22 Cycle (record dates December 16 to 22), as
// /api/market/history served them on December 28, 2026.
const DECEMBER = [
  ['2026-12-15', 0.021335860124520073, 46.8, 45591.81371513],
  ['2026-12-16', 0.02081480018202491, 46.86, 44416.43682125],
  ['2026-12-17', 0.0209738702288356, 46.87, 44751.73002839],
  ['2026-12-18', 0.02123693171781426, 46.91, 45267.67387202],
  ['2026-12-19', 0.021727254560126634, 46.94, 46286.29802826],
  ['2026-12-20', 0.02196657893407241, 46.76, 46979.21507389],
  ['2026-12-21', 0.021435291901929727, 46.73, 45874.0215767],
  ['2026-12-22', 0.021007377926545112, 46.83, 44855.20137559],
  ['2026-12-23', 0.02220846888615014, 46.86, 47397.67912505],
  ['2026-12-28', 0.02416783710390476, 49.08, 49237.55765366]
].map(([date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd]) => ({ date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }))

test('a Cycle starts on the latest Tuesday 00:00 UTC', () => {
  assert.equal(cycleStart(at('2026-12-15T00:00:00Z')), at('2026-12-15T00:00:00Z'))
  assert.equal(cycleStart(at('2026-12-21T23:59:59Z')), at('2026-12-15T00:00:00Z'))
  assert.equal(cycleStart(at('2026-12-22T00:00:00Z')), at('2026-12-22T00:00:00Z'))
  assert.equal(cycleStart(at('2026-12-28T14:35:00Z')), at('2026-12-22T00:00:00Z'))
  assert.equal(new Date(cycleStart(at('2027-03-04T08:00:00Z'))).getUTCDay(), 2)
})

test('a Cycle is the seven UTC days from Tuesday, each paid by the next day’s record', () => {
  const days = cycleDays(at('2026-12-15T00:00:00Z'))
  assert.equal(days.length, CYCLE_DAYS)
  assert.deepEqual([...days].map(({ day }) => day), ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'])
  assert.deepEqual([...days].map(({ recordDate }) => recordDate), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'])
  assert.equal(recordDate('2026-12-31'), '2027-01-01')
})

test('a Cycle is settled from 18:00 UTC on the Tuesday it ends', () => {
  const start = at('2026-12-22T00:00:00Z')
  assert.equal(settledAt(start), at('2026-12-29T18:00:00Z'))
  // On December 28 the latest settled Cycle is December 15 to 22; the next one settles a day later.
  assert.deepEqual([...settledCycles(DECEMBER, at('2026-12-28T14:35:00Z'))].map(time => new Date(time).toISOString().slice(0, 10)), ['2026-12-15', '2026-12-08'])
  assert.equal(settledCycles(DECEMBER, at('2026-12-29T17:59:59Z'))[0], at('2026-12-15T00:00:00Z'))
  assert.equal(settledCycles(DECEMBER, at('2026-12-29T18:00:00Z'))[0], start)
  assert.equal(settledCycles([], Date.now()).length, 0)
})

test('Cycles with no recorded day are left out of the list', () => {
  const points = [
    { ...DECEMBER[0], date: '2026-11-04' },
    { ...DECEMBER[0], date: '2026-12-08' }
  ]
  const starts = [...settledCycles(points, at('2026-12-28T12:00:00Z'))].map(time => new Date(time).toISOString().slice(0, 10))
  // Nov 3 has its Nov 4 record and Dec 1 its Dec 8 record; Nov 10, 17 and 24 and Dec 8 to 22 have none.
  assert.deepEqual(starts, ['2026-12-01', '2026-11-03'])
})

test('the worked example: 100 TH at 12 W/TH with 20% off over December 15 to 22', () => {
  const miner = { power: 100, efficiency: 12, discount: 20 }
  const cycle = miningModeCycle(DECEMBER, at('2026-12-15T00:00:00Z'), miner, marketSnapshot)
  assert.deepEqual([...cycle.missing], [])
  assert.equal(cycle.days.length, 7)
  assert.deepEqual([...cycle.days].map(day => day.recordDate), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'])
  const first = cycle.days[0]
  // December 15, paid by the December 16 record: 46.86 sats × 100 TH; maintenance (0.05 × 24 × 12 ÷ 1000 + 0.0089)
  // × 0.8 = $0.01864 per TH, $1.864 at that day's $44,416.44.
  assert.equal(first.day, '2026-12-15')
  assert.ok(Math.abs(first.rewardBtc - 0.00004686) < 1e-15)
  assert.ok(Math.abs(first.maintenanceBtc - 1.864 / 44416.43682125) < 1e-12)
  assert.ok(Math.abs(first.netBtc - (0.00004686 - 1.864 / 44416.43682125)) < 1e-12)
  assert.equal(first.protected, false)
  const expected = DECEMBER.slice(1, 8).reduce((total, point) => total + point.rewardSatPerThDay * 100 / SATS - 1.864 / point.btcPriceUsd, 0)
  assert.ok(Math.abs(cycle.totalBtc - expected) < 1e-12)
  assert.ok(cycle.days.every(day => day.netBtc > 0))
  assert.ok(Math.abs(cycle.totalUsd - cycle.days.reduce((total, day) => total + day.netUsd, 0)) < 1e-12)
})

test('the worked example: 100 TH at 20 W/TH with no discount floors every day at zero', () => {
  const miner = { power: 100, efficiency: 20, discount: 0 }
  const cycle = miningModeCycle(DECEMBER, at('2026-12-15T00:00:00Z'), miner, marketSnapshot)
  // Maintenance is 0.05 × 24 × 20 ÷ 1000 + 0.0089 = $0.0329 per TH, above every day's reward of about $0.021.
  assert.ok(cycle.days.every(day => day.protected && day.netBtc === 0 && day.netUsd === 0))
  assert.ok(cycle.days.every(day => day.maintenanceBtc > day.rewardBtc))
  assert.equal(cycle.totalBtc, 0)
  assert.equal(cycle.totalUsd, 0)
})

test('the zero floor applies to each day on its own', () => {
  const miner = { power: 10, efficiency: 15, discount: 0 }
  // $0.05 per TH earns above the $0.0269 maintenance; $0.01 is below it and floors at zero, without
  // taking anything from the good day.
  const good = { date: '2027-01-06', rewardUsdPerThDay: 0.05, rewardSatPerThDay: 50, btcPriceUsd: 100000, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }
  const bad = { ...good, date: '2027-01-07', rewardUsdPerThDay: 0.01, rewardSatPerThDay: 10 }
  const goodDay = miningModeDay(good, miner, marketSnapshot)
  const badDay = miningModeDay(bad, miner, marketSnapshot)
  assert.equal(goodDay.day, '2027-01-05')
  assert.ok(Math.abs(goodDay.netUsd - (0.05 - 0.0269) * 10) < 1e-12)
  assert.ok(Math.abs(goodDay.netBtc - (0.05 - 0.0269) * 10 / 100000) < 1e-15)
  assert.equal(badDay.protected, true)
  assert.equal(badDay.netBtc, 0)
  assert.ok(Math.abs(badDay.maintenanceBtc - 0.0269 * 10 / 100000) < 1e-15)
})

test('a Cycle with a missing day lists it and has no total', () => {
  const miner = { power: 100, efficiency: 12, discount: 20 }
  const points = DECEMBER.filter(point => point.date !== '2026-12-19')
  const cycle = miningModeCycle(points, at('2026-12-15T00:00:00Z'), miner, marketSnapshot)
  assert.deepEqual([...cycle.missing], ['2026-12-18'])
  assert.equal(cycle.days.length, 6)
  assert.equal(cycle.totalBtc, undefined)
  assert.equal(cycle.totalUsd, undefined)
  assert.equal(cycle.end - cycle.start, 7 * DAY_MS)
})

test('the comparison says which mode paid more and by how much', () => {
  assert.deepEqual({ ...compareModes(0.0001, 0.00015) }, { better: 'minerWars', difference: 0.00015 - 0.0001, relative: (0.00015 - 0.0001) / 0.0001 })
  const mining = compareModes(0.0002, 0.00005)
  assert.equal(mining.better, 'mining')
  assert.ok(Math.abs(mining.difference - 0.00015) < 1e-15)
  // Under half a satoshi apart is a tie, since GoMining credits whole satoshis.
  assert.equal(compareModes(0.00010000, 0.000100004).better, 'equal')
  // With nothing from Mining Mode there is no relative change.
  assert.equal(compareModes(0, 0.0001).relative, undefined)
  assert.equal(compareModes(0, 0.0001).better, 'minerWars')
})

test('a switch costs one day of Mining Mode reward each way, at the latest payout', () => {
  assert.deepEqual({ ...SWITCH_DAYS }, { join: 1, leave: 1 })
  const miner = { power: 100, efficiency: 12, discount: 20 }
  const latest = DECEMBER.at(-1)
  const cost = switchCost(latest, miner, marketSnapshot)
  const net = 49.08 * 100 / SATS - 1.864 / latest.btcPriceUsd
  assert.equal(cost.day.recordDate, '2026-12-28')
  assert.equal(cost.day.day, '2026-12-27')
  assert.ok(Math.abs(cost.join.btc - net) < 1e-12)
  assert.ok(Math.abs(cost.leave.btc - net) < 1e-12)
  assert.equal(cost.join.days, 1)
  assert.equal(cost.leave.days, 1)
  // A miner whose day floors at zero loses nothing by switching.
  const zero = switchCost(latest, { power: 100, efficiency: 20, discount: 0 }, marketSnapshot)
  assert.equal(zero.join.btc, 0)
  assert.equal(zero.leave.usd, 0)
})
