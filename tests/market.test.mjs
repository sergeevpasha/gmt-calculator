import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import typescript from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as serverRenderer from 'vue/server-renderer'
import { loadModule } from './load-module.mjs'

const { marketSnapshot, normalizeMarket, parseSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } = loadModule('data/cache')
const snapshot = parseSnapshot(JSON.parse(readFileSync(new URL('../data/gomining-snapshot.json', import.meta.url), 'utf8')))
const liveCacheControl = 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600'

async function renderPricePage (prices) {
  const filename = 'price-per-th.vue'
  const source = readFileSync(new URL(`../pages/${filename}`, import.meta.url), 'utf8')
  const { descriptor } = parse(source, { filename })
  const { content } = compileScript(descriptor, { id: 'price-per-th', inlineTemplate: true, templateOptions: { ssr: true } })
  const { outputText } = typescript.transpileModule(content.replace('import.meta.server', 'true'), {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 }
  })
  const exports = {}
  const imports = { vue, 'vue/server-renderer': serverRenderer, '~/data/cache': { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } }
  runInNewContext(outputText, {
    exports,
    require: name => imports[name],
    computed: vue.computed,
    async useFetch (url) {
      assert.equal(url, '/api/market/prices')
      return { data: vue.shallowRef(await prices({})) }
    },
    usePageMeta () {},
    useRequestEvent () {}
  })
  return serverRenderer.renderToString(vue.createSSRApp(exports.default))
}

function tableRows (table) {
  return [...table.matchAll(/<tr>(.*?)<\/tr>/gs)].map(([, row]) =>
    [...row.matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)].map(([, cell]) => cell.trim())
  )
}

function marketRequests ({ now = Date.now, readGoMining, readStoredMarket, waitUntil = () => {}, timers = { setTimeout, clearTimeout } }) {
  const { default: handler } = loadModule('server/api/market.get', {
    Date: { now, parse: Date.parse },
    defineEventHandler: handler => handler,
    getQuery: event => event.query,
    setResponseHeader: (event, name, value) => event.headers.set(name, value),
    console: { error () {} },
    readGoMining,
    readStoredMarket,
    ...timers
  }, { '@vercel/functions': { waitUntil } })
  return async (query = {}) => {
    const headers = new Headers()
    const data = structuredClone(await handler({ headers, query }))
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

test('the upgrade deadline serves the newest available reading while the shared refresh is pending', async (t) => {
  const cachedReading = { ...snapshot, fetchedAt: '2030-01-01T23:54:00.000Z' }
  const dailyReading = normalizeMarket({ ...snapshot, fetchedAt: '2030-01-02T00:00:00.000Z' }, 'snapshot')
  const refreshedReading = { ...snapshot, fetchedAt: '2030-01-02T00:05:00.000Z' }
  let now = Date.parse(cachedReading.fetchedAt)
  const refresh = Promise.withResolvers()
  const readGoMining = t.mock.fn()
  readGoMining.mock.mockImplementationOnce(async () => cachedReading)
  readGoMining.mock.mockImplementation(() => refresh.promise)
  let expire
  let stored = Promise.resolve(dailyReading)
  const waitUntil = t.mock.fn()
  const request = marketRequests({
    now: () => now,
    readGoMining,
    readStoredMarket: () => stored,
    waitUntil,
    timers: {
      setTimeout (callback, delay) {
        assert.equal(delay, 1000)
        expire = callback
      },
      clearTimeout () {}
    }
  })

  const live = await request()
  now += 11 * 60 * 1000
  const upgrade = request({ for: 'upgrade' })
  const regular = request()
  assert.equal(waitUntil.mock.callCount(), 1)
  const registered = waitUntil.mock.calls[0].arguments[0]
  await Promise.resolve()
  expire()
  assert.deepEqual(await upgrade, { data: structuredClone(dailyReading), cacheControl: 'no-store' })
  assert.equal(readGoMining.mock.callCount(), 2)

  // If storage also stalls, the in-memory reading can still make the deadline.
  stored = new Promise(() => {})
  const fallback = request({ for: 'upgrade' })
  expire()
  assert.deepEqual(await fallback, { data: { ...live.data, source: 'snapshot' }, cacheControl: 'no-store' })
  assert.equal(waitUntil.mock.callCount(), 2)
  assert.equal(waitUntil.mock.calls[1].arguments[0], registered)

  refresh.resolve(refreshedReading)
  assert.equal((await registered).fetchedAt, refreshedReading.fetchedAt)
  const recovered = await regular
  assert.equal(recovered.data.source, 'live')
  assert.equal(recovered.data.fetchedAt, refreshedReading.fetchedAt)
  assert.equal(recovered.cacheControl, liveCacheControl)
  assert.deepEqual(await request({ for: 'upgrade' }), recovered)
  assert.equal(waitUntil.mock.callCount(), 2)
  assert.equal(readGoMining.mock.callCount(), 2)
})

test('sparse miner prices render on the server and agree with the calculator and daily history', async () => {
  const reading = parseSnapshot({
    ...snapshot,
    presets: [
      ...snapshot.presets,
      { energyEfficiency: 17, power: 1, priceUsdt: 10.49 },
      { energyEfficiency: 17, power: 3, priceUsdt: 30.49 },
      { energyEfficiency: 19, power: 3, priceUsdt: 24.99 }
    ]
  })
  const market = normalizeMarket(reading, 'snapshot')
  const { marketPricePoint, recordMarketPrices, readPriceHistory } = loadModule('server/utils/market-prices')
  await recordMarketPrices(market)
  const { default: prices } = loadModule('server/api/market/prices.get', {
    defineEventHandler: handler => handler,
    setResponseHeader () {},
    readStoredMarket: () => market,
    readPriceHistory,
    marketPricePoint
  })

  const html = await renderPricePage(prices)
  const [quotes, catalog] = [...html.matchAll(/<table\b[^>]*>(.*?)<\/table>/gs)].map(([, table]) => tableRows(table))
  const [heading, ...sizes] = catalog
  const at17 = heading.indexOf('17 W/TH')
  const at19 = heading.indexOf('19 W/TH')
  assert.equal(sizes.find(row => row[0] === '1 TH')[at17], '$10.49')
  assert.equal(sizes.find(row => row[0] === '3 TH')[at17], '$30.49')
  assert.equal(sizes.find(row => row[0] === '3 TH')[at19], '$24.99')
  assert.deepEqual(quotes.find(row => row[0] === '17 W/TH'), ['17 W/TH', '$10.49', 'Listed'])
  assert.deepEqual(quotes.find(row => row[0] === '19 W/TH'), ['19 W/TH', '$8.33', 'Estimated'])

  const { minerPrice } = useInvest(() => market)
  const { pricesUsdPerTh, history } = await prices({})
  assert.deepEqual(pricesUsdPerTh, history[0].pricesUsdPerTh)
  for (const efficiency of Object.keys(pricesUsdPerTh).map(Number)) {
    assert.equal(pricesUsdPerTh[efficiency], minerPrice(1, efficiency))
  }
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
    recordMarketPrices,
    notifyIndexNow: async () => ({ outcome: 'skipped', reason: 'not the production deployment' })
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

test('the homepage request serves the stored reading, and the bundled snapshot only when none is stored', async () => {
  const storedReading = normalizeMarket({
    ...snapshot,
    fetchedAt: '2026-12-18T04:00:00.000Z',
    income: { ...snapshot.income, createdAt: '2026-12-18T03:31:00.000Z', btcCourseInUsd: 45267.67, totalIncomePerThToday: 0.0212369 }
  }, 'snapshot')
  let stored = storedReading
  const request = marketRequests({
    readGoMining: () => Promise.reject(new Error('GoMining unavailable')),
    readStoredMarket: () => Promise.resolve(stored)
  })

  const served = await request({ for: 'page' })
  assert.deepEqual(served, { data: structuredClone(storedReading), cacheControl: 'no-store' })
  assert.equal(served.data.incomeDate, '2026-12-18T03:31:00.000Z')
  assert.equal(served.data.btcPriceUsd, 45267.67)
  stored = undefined
  assert.deepEqual(await request({ for: 'page' }), { data: structuredClone(marketSnapshot), cacheControl: 'no-store' })
})

test('the homepage state starts from the served reading and keeps the snapshot when nothing is served', async () => {
  const storedReading = normalizeMarket({ ...snapshot, fetchedAt: '2026-12-18T04:00:00.000Z' }, 'snapshot')
  const setup = (served) => {
    const state = new Map()
    const requests = []
    const { useMarketData } = loadModule('composables/useMarketData', {
      shallowRef: vue.shallowRef,
      useState: (key, init) => state.get(key) ?? state.set(key, vue.ref(init())).get(key),
      useFetch: (url, options) => {
        requests.push({ url, options })
        return Promise.resolve({ data: vue.shallowRef(served) })
      }
    })
    return { data: useMarketData(), requests }
  }

  const page = setup(storedReading)
  await page.data.load()
  assert.equal(page.requests[0].url, '/api/market')
  assert.equal(page.requests[0].options.query.for, 'page')
  assert.deepEqual(structuredClone(page.data.market.value), structuredClone(storedReading))
  assert.equal(page.data.status.value, 'snapshot')

  const offline = setup(null)
  await offline.data.load()
  assert.deepEqual(structuredClone(offline.data.market.value), structuredClone(marketSnapshot))
  assert.equal(offline.data.status.value, 'loading')
})
