import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { test } from 'node:test'
import { loadModule, root } from './load-module.mjs'

const { SITEMAP_PAGES } = loadModule('data/pages')
const sitemap = loadModule('server/utils/sitemap')
const sitemapEntries = input => structuredClone(sitemap.sitemapEntries(input))
const { INDEXNOW_ENDPOINT, changedAddresses: changedIn, indexNowBody: bodyIn, submitToIndexNow } = loadModule('server/utils/indexnow', { URL, AbortSignal })
const { findIndexNowKey } = loadModule('server/indexnow-key', {}, { 'node:fs': fs, 'node:path': path })

// The module runs in its own context, so copy what it returns into this one before comparing.
const changedAddresses = (...args) => structuredClone(changedIn(...args))
const indexNowBody = (...args) => structuredClone(bodyIn(...args))

const publicDir = path.join(root, 'public')
const key = findIndexNowKey(publicDir)
const SITE = 'https://gmt.guru'

const entriesFor = (builtAt, latestPayout, latestPrice, pages = SITEMAP_PAGES) =>
  sitemapEntries({ siteUrl: SITE, pages, builtAt, latestPayout, latestPrice })

// Today's run: built yesterday afternoon, payout and catalog read this morning.
const yesterday = entriesFor('2026-12-28T15:00:00.000Z', '2026-12-28', '2026-12-28')
const today = entriesFor('2026-12-28T15:00:00.000Z', '2026-12-29', '2026-12-29')
const accepted = entries => Object.fromEntries(entries.map(({ url, modifiedAt }) => [url, modifiedAt]))
const urlsOf = changesWith => [...SITEMAP_PAGES].filter(page => page.changesWith === changesWith).map(page => `${SITE}${page.path}`)
// Addresses that change with the daily reading: what a run sends when no deploy came in between.
const daily = urlsOf('payout').length + urlsOf('prices').length

function memoryStore (initial = null, { failWrite = false } = {}) {
  const items = new Map(initial ? [['indexnow:submitted', initial]] : [])
  return {
    items,
    getItem: async name => items.get(name) ?? null,
    async setItem (name, value) {
      if (failWrite) { throw new Error('store is down') }
      items.set(name, structuredClone(value))
    }
  }
}

function fakeFetch (answer = () => new Response('', { status: 200 })) {
  const calls = []
  const fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) })
    return answer(url, init)
  }
  return { calls, fetch }
}

function recordingLog () {
  const lines = []
  return { lines, log: { info: line => lines.push(['info', line]), error: line => lines.push(['error', line]) } }
}

function run ({ entries = today, store = memoryStore(), fetch = fakeFetch(), production = true, withKey = key, timeout } = {}) {
  const { lines, log } = recordingLog()
  return submitToIndexNow({ production, key: withKey, readEntries: async () => entries, store, fetch: fetch.fetch, log, timeout })
    .then(result => ({ result: structuredClone(result), lines, store, fetch }))
}

test('the key comes from its public key file and is written nowhere else', () => {
  assert.match(key, /^[0-9a-f]{32}$/)
  assert.equal(fs.readFileSync(path.join(publicDir, `${key}.txt`), 'utf8').trim(), key)
  const sources = ['nuxt.config.ts', 'app.vue', 'error.vue', 'server', 'data', 'composables', 'components', 'pages', 'plugins', 'utils', 'scripts', 'tests', 'README.md', 'AGENTS.md']
  const files = sources.flatMap(source => fs.statSync(path.join(root, source)).isDirectory()
    ? fs.readdirSync(path.join(root, source), { recursive: true }).map(name => path.join(source, name))
    : [source]).filter(name => fs.statSync(path.join(root, name)).isFile())
  for (const name of files) {
    assert.ok(!fs.readFileSync(path.join(root, name), 'utf8').includes(key), `${name} holds no copy of the key`)
  }
  assert.ok(files.length > 50)
})

test('the build reads the key from the public directory Nuxt serves', () => {
  const { default: config } = loadModule('nuxt.config', { defineNuxtConfig: config => config, process: { env: {} } }, {
    'node:path': path,
    './server/indexnow-key': { findIndexNowKey }
  })
  assert.equal(config.runtimeConfig.indexNowKey, '')
  const nuxt = { options: { rootDir: root, dir: { public: 'public' }, runtimeConfig: { ...config.runtimeConfig } } }
  for (const module of config.modules.filter(module => typeof module === 'function')) { module({}, nuxt) }
  assert.equal(nuxt.options.runtimeConfig.indexNowKey, key)
  assert.equal(findIndexNowKey(path.join(root, 'tests')), '')
})

test('a deploy dates pages by its full build time and the sitemap keeps its day', () => {
  const [home] = entriesFor('2026-12-28T15:00:00.000Z', '2026-12-29', '2026-12-29')
  assert.deepEqual(home, { url: `${SITE}/`, lastmod: '2026-12-28', modifiedAt: '2026-12-28T15:00:00.000Z' })
  const rewards = today.find(entry => entry.url === `${SITE}/rewards`)
  assert.deepEqual(rewards, { url: `${SITE}/rewards`, lastmod: '2026-12-29', modifiedAt: '2026-12-29' })
})

test('the first run sends every sitemap address once', () => {
  const urls = changedAddresses(today, null)
  assert.equal(urls.length, SITEMAP_PAGES.length)
  assert.equal(new Set(urls).size, urls.length)
  assert.deepEqual(changedAddresses(today, {}), urls)
})

test('a run sends only the addresses whose lastmod is newer than the last accepted submission', () => {
  const urls = changedAddresses(today, accepted(yesterday))
  assert.deepEqual(urls.sort(), [...urlsOf('payout'), ...urlsOf('prices')].sort())
  // The run of December 28 still found the payout of the 27th. The payout of the 28th, published late
  // and found on the 29th, is dated before that run but after the time its pages were accepted with.
  const beforeLate = entriesFor('2026-12-20T15:00:00.000Z', '2026-12-27', '2026-12-28')
  const late = entriesFor('2026-12-20T15:00:00.000Z', '2026-12-28', '2026-12-29')
  assert.deepEqual(changedAddresses(late, accepted(beforeLate)).sort(), [...urlsOf('payout'), ...urlsOf('prices')].sort())
})

test('a run with nothing new sends nothing', () => {
  assert.deepEqual(changedAddresses(today, accepted(today)), [])
})

test('a deploy sends the pages it added and the pages it changed, even later the same day', () => {
  const morning = entriesFor('2026-12-29T02:00:00.000Z', '2026-12-29', '2026-12-29', SITEMAP_PAGES.slice(1))
  const evening = entriesFor('2026-12-29T18:00:00.000Z', '2026-12-29', '2026-12-29')
  const urls = changedAddresses(evening, accepted(morning))
  // The evening build is newer than the day's readings, so it dates every page, the added one included.
  assert.ok(urls.includes(`${SITE}${SITEMAP_PAGES[0].path}`))
  assert.deepEqual(urls.sort(), [...SITEMAP_PAGES].map(page => `${SITE}${page.path}`).sort())
  const sameBuild = entriesFor('2026-12-29T02:00:00.000Z', '2026-12-29', '2026-12-29')
  assert.deepEqual(changedAddresses(sameBuild, accepted(morning)), [`${SITE}${SITEMAP_PAGES[0].path}`])
})

test('the submission is one POST to api.indexnow.org with the host, the key, its location and the addresses', async () => {
  const { result, lines, store, fetch } = await run({ store: memoryStore(accepted(yesterday)) })
  assert.equal(fetch.calls.length, 1)
  const [{ url, init, body }] = fetch.calls
  assert.equal(url, 'https://api.indexnow.org/indexnow')
  assert.equal(INDEXNOW_ENDPOINT, url)
  assert.equal(init.method, 'POST')
  assert.equal(init.headers['Content-Type'], 'application/json; charset=utf-8')
  assert.ok(init.signal instanceof AbortSignal)
  const urlList = [...urlsOf('payout'), ...urlsOf('prices')]
  assert.deepEqual({ ...body, urlList: [...body.urlList].sort() }, { host: 'gmt.guru', key, keyLocation: `https://gmt.guru/${key}.txt`, urlList: urlList.sort() })
  assert.deepEqual(indexNowBody(key, ['https://gmt.guru/']), { host: 'gmt.guru', key, keyLocation: `https://gmt.guru/${key}.txt`, urlList: ['https://gmt.guru/'] })
  assert.deepEqual(result, { outcome: 'submitted', status: 200, sent: urlList.length })
  assert.deepEqual(lines, [['info', `IndexNow submitted: HTTP 200, ${urlList.length} addresses`]])
  assert.deepEqual(store.items.get('indexnow:submitted'), accepted(today))
})

test('an accepted first run records every address, so the next run with nothing new sends nothing', async () => {
  const store = memoryStore()
  const first = await run({ store, fetch: fakeFetch(() => new Response('', { status: 202 })) })
  assert.deepEqual(first.result, { outcome: 'submitted', status: 202, sent: SITEMAP_PAGES.length })
  assert.equal(first.fetch.calls[0].body.urlList.length, 65)

  const second = await run({ store })
  assert.equal(second.fetch.calls.length, 0)
  assert.deepEqual(second.result, { outcome: 'nothing-new', sent: 0 })
  assert.deepEqual(second.lines, [['info', 'IndexNow nothing new: 0 addresses sent']])
})

test('a rejected or failed submission records nothing and goes out again with the next run', async () => {
  const store = memoryStore(accepted(yesterday))
  const rejected = await run({ store, fetch: fakeFetch(() => new Response('Too Many Requests', { status: 429 })) })
  assert.deepEqual(rejected.result, { outcome: 'rejected', status: 429, sent: daily, error: 'Too Many Requests' })
  assert.deepEqual(rejected.lines, [['error', `IndexNow rejected: HTTP 429, ${daily} addresses not accepted: Too Many Requests`]])
  assert.deepEqual(store.items.get('indexnow:submitted'), accepted(yesterday))

  const offline = await run({ store, fetch: fakeFetch(() => { throw new TypeError('fetch failed') }) })
  assert.deepEqual(offline.result, { outcome: 'failed', sent: daily, error: 'TypeError: fetch failed' })
  assert.deepEqual(store.items.get('indexnow:submitted'), accepted(yesterday))

  const retry = await run({ store })
  assert.deepEqual(retry.fetch.calls[0].body.urlList, rejected.fetch.calls[0].body.urlList)
  assert.equal(retry.result.outcome, 'submitted')
  assert.deepEqual(store.items.get('indexnow:submitted'), accepted(today))
})

test('a submission that outlasts its timeout fails without throwing', async () => {
  const hang = fakeFetch((url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason))))
  const started = Date.now()
  const { result, lines } = await run({ fetch: hang, timeout: 50 })
  assert.ok(Date.now() - started < 2000)
  assert.equal(result.outcome, 'failed')
  assert.match(result.error, /^TimeoutError/)
  assert.equal(lines.length, 1)
  assert.equal(lines[0][0], 'error')
})

test('an unreadable record or an unwritable one never throws', async () => {
  const unreadable = { getItem: async () => { throw new Error('store is down') }, setItem: async () => {} }
  const { result, fetch } = await run({ store: unreadable })
  assert.deepEqual(result, { outcome: 'failed', sent: 0, error: 'Error: store is down' })
  assert.equal(fetch.calls.length, 0)

  const unwritable = await run({ store: memoryStore(null, { failWrite: true }) })
  assert.equal(unwritable.result.outcome, 'submitted')
  assert.match(unwritable.result.error, /not recorded.*store is down/)
  assert.equal(unwritable.lines[0][0], 'error')
})

test('only production submits, and only with a key', async () => {
  const preview = await run({ production: false })
  assert.deepEqual(preview.result, { outcome: 'skipped', reason: 'not the production deployment' })
  assert.equal(preview.fetch.calls.length, 0)
  assert.deepEqual(preview.lines, [['info', 'IndexNow skipped: not the production deployment']])

  const keyless = await run({ withKey: '' })
  assert.deepEqual(keyless.result, { outcome: 'skipped', reason: 'no key file in public/' })
  assert.equal(keyless.fetch.calls.length, 0)
})

test('notifyIndexNow submits only when Vercel says this is production', async () => {
  for (const [VERCEL_ENV, expected] of [['production', 'submitted'], ['preview', 'skipped'], [undefined, 'skipped']]) {
    const store = memoryStore()
    const requests = fakeFetch()
    const { notifyIndexNow } = loadModule('server/utils/indexnow', {
      URL,
      AbortSignal,
      fetch: requests.fetch,
      process: { env: { VERCEL_ENV } },
      useRuntimeConfig: () => ({ builtAt: '2026-12-28T15:00:00.000Z', indexNowKey: key }),
      useStorage: name => { assert.equal(name, 'market'); return store },
      readSitemapInput: async () => ({ siteUrl: SITE, pages: SITEMAP_PAGES, builtAt: '2026-12-28T15:00:00.000Z', latestPayout: '2026-12-29', latestPrice: '2026-12-29' }),
      sitemapEntries,
      console: { info () {}, error () {} }
    })
    const result = await notifyIndexNow()
    assert.equal(result.outcome, expected, `VERCEL_ENV=${VERCEL_ENV}`)
    assert.equal(requests.calls.length, expected === 'submitted' ? 1 : 0)
  }
})

function cronHandler ({ calls, notifyIndexNow }) {
  const { default: handler } = loadModule('server/api/cron/refresh-market.get', {
    process: { env: { CRON_SECRET: 'secret' } },
    defineEventHandler: handler => handler,
    getHeader: (event, name) => event.headers[name],
    createError: error => Object.assign(new Error(error.statusMessage), error),
    setResponseHeader () {},
    readGoMining: async () => { calls.push('read'); return { fetchedAt: '2026-12-29T04:00:01.000Z', presets: [1, 2], aiPresets: [] } },
    storeGoMining: async () => { calls.push('store'); return { incomeDate: '2026-12-29T03:31:00.000Z', btcPriceUsd: 90000 } },
    recordMarketPrices: async () => { calls.push('prices') },
    notifyIndexNow: async () => { calls.push('indexnow'); return notifyIndexNow() }
  })
  return handler
}

test('the cron stores the reading before it submits, and a failed submission keeps the run successful', async () => {
  const calls = []
  const failed = { outcome: 'failed', sent: daily, error: 'TimeoutError: The operation was aborted due to timeout' }
  const handler = cronHandler({ calls, notifyIndexNow: () => failed })
  const answer = structuredClone(await handler({ headers: { authorization: 'Bearer secret' } }))
  assert.deepEqual(calls, ['read', 'store', 'prices', 'indexnow'])
  assert.equal(answer.stored, true)
  assert.equal(answer.payoutDate, '2026-12-29T03:31:00.000Z')
  assert.deepEqual(answer.indexNow, failed)

  await assert.rejects(handler({ headers: {} }), { statusCode: 401 })
  assert.equal(calls.length, 4)
})
