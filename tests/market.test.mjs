import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot, normalizeMarket, parseSnapshot } = loadModule('data/gomining')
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
