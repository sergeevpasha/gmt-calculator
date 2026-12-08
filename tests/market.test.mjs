import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot, normalizeMarket, parseSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } = loadModule('data/cache')
const snapshot = parseSnapshot(JSON.parse(readFileSync(new URL('../data/gomining-snapshot.json', import.meta.url), 'utf8')))
const liveCacheControl = 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600'

function marketRequests ({ now = Date.now, readGoMining, readStoredMarket }) {
  const { default: handler } = loadModule('server/api/market.get', {
    Date: { now },
    defineEventHandler: handler => handler,
    setResponseHeader: (event, name, value) => event.headers.set(name, value),
    console: { error () {} },
    readGoMining,
    readStoredMarket
  })
  return async () => {
    const headers = new Headers()
    const data = structuredClone(await handler({ headers }))
    return { data, cacheControl: headers.get('Cache-Control') }
  }
}

test('a live reading is served as saved after expiry and a failed refresh', async (t) => {
  const firstReading = {
    ...snapshot,
    fetchedAt: '2026-09-11T04:00:00.000Z',
    income: { ...snapshot.income, createdAt: '2026-09-11T03:31:00.000Z', btcCourseInUsd: 80000 }
  }
  let now = Date.parse(firstReading.fetchedAt)
  let reading = firstReading
  const readGoMining = t.mock.fn(() => reading
    ? Promise.resolve(reading)
    : Promise.reject(new Error('GoMining unavailable')))
  const readStoredMarket = t.mock.fn(() => Promise.resolve(marketSnapshot))
  const request = marketRequests({ now: () => now, readGoMining, readStoredMarket })

  const live = await request()
  assert.equal(live.data.source, 'live')
  assert.equal(live.data.fetchedAt, firstReading.fetchedAt)
  assert.equal(live.data.incomeDate, firstReading.income.createdAt)
  assert.equal(live.data.btcPriceUsd, firstReading.income.btcCourseInUsd)
  assert.equal(live.cacheControl, liveCacheControl)

  reading = undefined
  now += 10 * 60 * 1000 - 1
  assert.deepEqual(await request(), live)
  assert.equal(readGoMining.mock.callCount(), 1)

  now += 1
  const saved = { data: { ...live.data, source: 'snapshot' }, cacheControl: 'no-store' }
  assert.deepEqual(await request(), saved)
  assert.deepEqual(await request(), saved)
  assert.equal(readGoMining.mock.callCount(), 3)
  assert.equal(readStoredMarket.mock.callCount(), 0)

  reading = {
    ...firstReading,
    fetchedAt: new Date(now).toISOString(),
    income: { ...firstReading.income, btcCourseInUsd: 81000 }
  }
  const recovered = await request()
  assert.equal(recovered.data.source, 'live')
  assert.equal(recovered.data.fetchedAt, reading.fetchedAt)
  assert.equal(recovered.data.btcPriceUsd, reading.income.btcCourseInUsd)
  assert.equal(recovered.cacheControl, liveCacheControl)
  assert.deepEqual(await request(), recovered)
  assert.equal(readGoMining.mock.callCount(), 4)
})

test('without an in-memory reading, the route serves the daily reading before the bundled snapshot', async () => {
  const dailyReading = normalizeMarket({ ...snapshot, fetchedAt: '2026-09-10T04:00:00.000Z' }, 'snapshot')
  let stored = dailyReading
  const request = marketRequests({
    readGoMining: () => Promise.reject(new Error('GoMining unavailable')),
    readStoredMarket: () => Promise.resolve(stored)
  })

  assert.deepEqual(await request(), { data: structuredClone(dailyReading), cacheControl: 'no-store' })
  stored = undefined
  assert.deepEqual(await request(), { data: structuredClone(marketSnapshot), cacheControl: 'no-store' })
})

test('the cron archives calculator prices by UTC catalog date and retains earlier payout history', async () => {
  const oldDay = '2026-12-05'
  const payoutDay = '2026-12-06'
  const oldReading = { ...snapshot, income: { ...snapshot.income, createdAt: `${oldDay}T03:31:00Z` } }
  const oldPoint = {
    date: oldDay,
    rewardUsdPerThDay: 0.03,
    rewardSatPerThDay: 40,
    btcPriceUsd: 75000,
    kwhPriceUsd: 0.05,
    serviceUsdPerThDay: 0.01
  }
  const storage = new Map([['series', [oldPoint]], [`history:${oldDay}`, oldReading]])
  const { storeGoMining, readStoredMarket } = loadModule('server/utils/gomining', {
    useStorage: () => ({
      getItem: key => structuredClone(storage.get(key)),
      setItem: (key, value) => storage.set(key, structuredClone(value))
    })
  })
  const hashes = new Map()
  const { setPriceHistoryRedis, marketPricePoint, recordMarketPrices, readPriceHistory } = loadModule('server/utils/market-prices')
  setPriceHistoryRedis({
    hset: (key, fields) => hashes.set(key, { ...hashes.get(key), ...structuredClone(fields) }),
    hgetall: key => hashes.get(key) ?? null
  })
  let reading = { ...snapshot, income: { ...snapshot.income, createdAt: `${payoutDay}T03:31:00Z` } }
  const { default: cron } = loadModule('server/api/cron/refresh-market.get', {
    defineEventHandler: handler => handler,
    process: { env: { CRON_SECRET: 'test-cron' } },
    getHeader: () => 'Bearer test-cron',
    setResponseHeader: () => {},
    readGoMining: () => reading,
    storeGoMining,
    recordMarketPrices
  })
  reading = { ...reading, fetchedAt: '2026-12-06T04:00:00.000Z' }
  await cron({})
  const firstPoint = structuredClone((await readPriceHistory())[0])

  // A repeated payout date must still leave a price point on each catalog date.
  reading = { ...reading, fetchedAt: '2026-12-07T04:00:00.000Z' }
  await cron({})
  reading = {
    ...reading,
    fetchedAt: '2026-12-07T04:05:00.000Z',
    presets: reading.presets.map(preset => ({ ...preset, priceUsdt: preset.priceUsdt + preset.power }))
  }
  await cron({})

  const points = structuredClone(await readPriceHistory())
  assert.deepEqual(points.map(point => point.date), ['2026-12-06', '2026-12-07'])
  assert.deepEqual(points[0], firstPoint)
  assert.notDeepEqual(points[1].pricesUsdPerTh, points[0].pricesUsdPerTh)
  assert.deepEqual(storage.get(`history:${oldDay}`), oldReading)
  assert.deepEqual(storage.get('series').map(point => point.date), [oldDay, payoutDay])
  assert.deepEqual(storage.get('series')[0], oldPoint)
  assert.equal(Object.hasOwn(storage.get('series')[1], 'pricesUsdPerTh'), false)

  const { default: prices } = loadModule('server/api/market/prices.get', {
    defineEventHandler: handler => handler,
    setResponseHeader: (event, name, value) => event.headers.set(name, value),
    readStoredMarket,
    readPriceHistory,
    marketPricePoint
  })
  const event = { headers: new Headers() }
  const result = await prices(event)
  const market = normalizeMarket(reading, 'snapshot')
  const { minerPrice, minEfficiency, maxEfficiency } = useInvest(() => market)
  const efficiencies = Array.from({ length: maxEfficiency() - minEfficiency() + 1 }, (_, index) => minEfficiency() + index)
  assert.deepEqual(Object.keys(result.pricesUsdPerTh).map(Number), efficiencies)
  for (const efficiency of efficiencies) {
    assert.equal(result.pricesUsdPerTh[efficiency], minerPrice(1, efficiency))
  }
  assert.deepEqual(structuredClone(result.pricesUsdPerTh), points[1].pricesUsdPerTh)
  assert.deepEqual(structuredClone(result.ladders), structuredClone(market.ladders))
  assert.equal(result.date, '2026-12-07')
  assert.equal(result.source, 'daily')
  assert.equal(event.headers.get('Cache-Control'), CDN_CACHE_CONTROL)

  storage.delete('snapshot')
  const saved = await prices(event)
  assert.equal(saved.date, marketSnapshot.fetchedAt.slice(0, 10))
  assert.equal(saved.source, 'snapshot')
  assert.equal(event.headers.get('Cache-Control'), SHORT_CDN_CACHE_CONTROL)
})
