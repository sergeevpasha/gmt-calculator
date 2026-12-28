import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import vm from 'node:vm'
import typescript from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as serverRenderer from 'vue/server-renderer'
import { loadModule, root } from './load-module.mjs'

const { LOCALES } = loadModule('data/locales/routes')
const { localeFormats } = loadModule('data/locales/format')
const { marketSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const savedMiner = loadModule('utils/savedMiner')
const { SAVED_MINER_KEY, RETURNING_VIEW_KEY, parseSavedMiner, serializeMiner, readSavedMiner, storeMiner, clearSavedMiner, firstTimeThisVisit, minerPayouts } = savedMiner

const invest = useInvest(() => marketSnapshot)
const LIMITS = { minEfficiency: invest.minEfficiency(), maxEfficiency: invest.maxEfficiency(), maxPower: invest.maxPower() }
const MINER = { efficiency: 15, power: 10, discount: 10 }

// Two recorded days with round numbers, so the expected net payouts can be worked out by hand below.
const POINTS = [
  { date: '2026-12-25', rewardUsdPerThDay: 0.047, rewardSatPerThDay: 47, btcPriceUsd: 100000, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 },
  { date: '2026-12-26', rewardUsdPerThDay: 0.048, rewardSatPerThDay: 48, btcPriceUsd: 100000, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 },
  { date: '2026-12-27', rewardUsdPerThDay: 0.05, rewardSatPerThDay: 50, btcPriceUsd: 100000, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }
]

// A Storage stand-in; `broken` makes every call throw, like Safari's private mode or blocked site data.
function memoryStorage (entries = {}, broken = false) {
  const map = new Map(Object.entries(entries))
  const guard = () => { if (broken) { throw new Error('SecurityError') } }
  return {
    map,
    getItem: (key) => { guard(); return map.has(key) ? map.get(key) : null },
    setItem: (key, value) => { guard(); map.set(key, String(value)) },
    removeItem: (key) => { guard(); map.delete(key) }
  }
}

test('a saved miner round-trips through its stored form', () => {
  const raw = serializeMiner(MINER)
  assert.deepEqual(JSON.parse(raw), { v: 1, ...MINER })
  assert.deepEqual({ ...parseSavedMiner(raw, LIMITS) }, MINER)
  // A fractional discount is a valid input in the calculator, so it is kept as typed.
  assert.deepEqual({ ...parseSavedMiner(serializeMiner({ efficiency: 12, power: 1, discount: 12.5 }), LIMITS) }, { efficiency: 12, power: 1, discount: 12.5 })
  assert.deepEqual({ ...parseSavedMiner(serializeMiner({ efficiency: 20, power: LIMITS.maxPower, discount: 100 }), LIMITS) }, { efficiency: 20, power: LIMITS.maxPower, discount: 100 })
})

test('a malformed saved entry is ignored', () => {
  const entries = [
    null,
    '',
    'not json',
    '{"v":1,',
    'null',
    '[]',
    '15',
    JSON.stringify({ efficiency: 15, power: 10, discount: 10 }),
    JSON.stringify({ v: 2, efficiency: 15, power: 10, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: '15', power: 10, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 15.5, power: 10, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 11, power: 10, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 21, power: 10, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 15, power: 0, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 15, power: 2.5, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 15, power: LIMITS.maxPower + 1, discount: 10 }),
    JSON.stringify({ v: 1, efficiency: 15, power: 10, discount: -1 }),
    JSON.stringify({ v: 1, efficiency: 15, power: 10, discount: 101 }),
    JSON.stringify({ v: 1, efficiency: 15, power: 10, discount: null }),
    JSON.stringify({ v: 1, efficiency: 15, power: 10 })
  ]
  for (const raw of entries) {
    assert.equal(parseSavedMiner(raw, LIMITS), null, String(raw))
  }
})

test('reading drops a malformed entry, and storage errors never break the calculator', () => {
  const storage = memoryStorage({ [SAVED_MINER_KEY]: '{"v":1,"efficiency":"x"}', other: 'kept' })
  assert.equal(readSavedMiner(storage, LIMITS), null)
  assert.equal(storage.map.has(SAVED_MINER_KEY), false)
  assert.equal(storage.map.get('other'), 'kept')

  assert.equal(readSavedMiner(memoryStorage(), LIMITS), null)
  assert.equal(readSavedMiner(undefined, LIMITS), null)
  const broken = memoryStorage({}, true)
  assert.equal(readSavedMiner(broken, LIMITS), null)
  assert.doesNotThrow(() => storeMiner(broken, MINER))
  assert.doesNotThrow(() => clearSavedMiner(broken))
  assert.doesNotThrow(() => storeMiner(undefined, MINER))
})

test('saving writes only efficiency, power and discount, and clearing removes them', () => {
  const storage = memoryStorage()
  storeMiner(storage, { ...MINER, btcPrice: 95000 })
  assert.deepEqual([...storage.map.keys()], [SAVED_MINER_KEY])
  assert.deepEqual(JSON.parse(storage.map.get(SAVED_MINER_KEY)), { v: 1, ...MINER })
  assert.deepEqual({ ...readSavedMiner(storage, LIMITS) }, MINER)
  clearSavedMiner(storage)
  assert.equal(storage.map.size, 0)
  assert.equal(readSavedMiner(storage, LIMITS), null)
})

// The composable with Nuxt's useState and a browser window around it, for one page load.
function pageLoad (local, session = memoryStorage()) {
  const store = new Map()
  const useState = (key, init) => {
    if (!store.has(key)) { store.set(key, vue.ref(init())) }
    return store.get(key)
  }
  const window = { localStorage: local, sessionStorage: session }
  const { useSavedMiner } = loadModule('composables/useSavedMiner', { useState, window })
  return { store, useState, window, useSavedMiner, session }
}

test('the composable saves, restores once per page and forgets', () => {
  const local = memoryStorage()
  const first = pageLoad(local)
  const visit = first.useSavedMiner()
  assert.equal(visit.restore(LIMITS), null)
  assert.equal(visit.returning.value, false)
  visit.save(MINER)
  assert.deepEqual({ ...visit.miner.value }, MINER)
  assert.deepEqual(JSON.parse(local.map.get(SAVED_MINER_KEY)), { v: 1, ...MINER })
  // Saving the miner again this visit does not make it a returning one.
  assert.equal(visit.returning.value, false)

  // The next visit finds it, and any later call on the same page reads the same state.
  const second = pageLoad(local)
  const back = second.useSavedMiner()
  assert.deepEqual({ ...back.restore(LIMITS) }, MINER)
  assert.equal(back.returning.value, true)
  local.map.delete(SAVED_MINER_KEY)
  assert.deepEqual({ ...second.useSavedMiner().restore(LIMITS) }, MINER)

  local.map.set(SAVED_MINER_KEY, serializeMiner(MINER))
  back.forget()
  assert.equal(back.miner.value, null)
  assert.equal(back.returning.value, false)
  assert.equal(local.map.has(SAVED_MINER_KEY), false)
  assert.equal(pageLoad(local).useSavedMiner().restore(LIMITS), null)

  // No localStorage at all: nothing is remembered and nothing throws.
  const blocked = pageLoad(memoryStorage({}, true)).useSavedMiner()
  assert.equal(blocked.restore(LIMITS), null)
  assert.doesNotThrow(() => blocked.save(MINER))
  assert.doesNotThrow(() => blocked.forget())
})

test('the analytics flag answers yes once per visit', () => {
  const session = memoryStorage()
  assert.equal(firstTimeThisVisit(session, RETURNING_VIEW_KEY), true)
  assert.equal(firstTimeThisVisit(session, RETURNING_VIEW_KEY), false)
  assert.equal(firstTimeThisVisit(memoryStorage(), RETURNING_VIEW_KEY), true)
  assert.equal(firstTimeThisVisit(undefined, RETURNING_VIEW_KEY), true)
  assert.equal(firstTimeThisVisit(memoryStorage({}, true), RETURNING_VIEW_KEY), true)
})

test('the returning payouts are the NFT calculator\'s figures for each recorded day', () => {
  const payouts = minerPayouts(POINTS, MINER, marketSnapshot)
  // 50 sat at $100,000 is $0.05 per TH. Fees: 0.05 $/kWh × 24 h × 15 W / 1000 = $0.018 and $0.0089 service,
  // less 10 % = $0.02421. Net $0.02579 per TH, × 10 TH. The day before paid 48 sat, so $0.02 less.
  assert.equal(payouts.latest.point.date, '2026-12-27')
  assert.ok(Math.abs(payouts.latest.profit - 0.2579) < 1e-12, payouts.latest.profit)
  assert.equal(payouts.previous.point.date, '2026-12-26')
  assert.ok(Math.abs(payouts.previous.profit - 0.2379) < 1e-12, payouts.previous.profit)
  assert.ok(Math.abs(payouts.change - 0.02) < 1e-12)
  assert.ok(Math.abs(payouts.relative - 0.02 / 0.2379) < 1e-12)

  // The calculator, given that day's sat reward, BTC rate and fees, says the same for every miner.
  for (const point of POINTS) {
    const dayMarket = { ...marketSnapshot, kwhPriceUsd: point.kwhPriceUsd, serviceUsdPerThDay: point.serviceUsdPerThDay }
    for (const efficiency of [12, 15, 20]) {
      for (const power of [1, 7, LIMITS.maxPower]) {
        for (const discount of [0, 12.5, 100]) {
          const miner = { efficiency, power, discount }
          const calculator = useInvest(() => dayMarket).nftProfitCalculator(efficiency, power, discount, point.rewardSatPerThDay, point.btcPriceUsd)
          assert.equal(savedMiner.minerDay(point, miner, marketSnapshot).profit, calculator.profit)
        }
      }
    }
  }

  // The previous recorded day is compared, whatever its date; a single day has nothing to compare.
  const gap = minerPayouts([POINTS[0], POINTS[2]], MINER, marketSnapshot)
  assert.equal(gap.previous.point.date, '2026-12-25')
  const single = minerPayouts([POINTS[2]], MINER, marketSnapshot)
  assert.equal(single.previous, undefined)
  assert.equal(single.change, undefined)
  assert.equal(minerPayouts([], MINER, marketSnapshot), undefined)
  // A previous day that netted exactly nothing has no relative change.
  const zero = { ...POINTS[1], rewardSatPerThDay: 24.21, rewardUsdPerThDay: 0.02421 }
  assert.equal(minerPayouts([zero, POINTS[2]], MINER, marketSnapshot).relative, undefined)
})

function compile (file, id) {
  const { descriptor } = parse(readFileSync(resolve(root, file), 'utf8'), { filename: file })
  const { content } = compileScript(descriptor, { id, inlineTemplate: true, templateOptions: { ssr: true } })
  return typescript.transpileModule(content, { compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 } }).outputText
}
const returningSource = compile('components/ReturningMiner.vue', 'returning-miner')

// Renders the returning view as the server does, then runs its mount hook as the browser would.
async function renderReturning (page, locale, props, { analytics = loadModule('utils/analytics'), useGtag } = {}) {
  const formats = localeFormats(locale)
  const copy = loadModule(`data/locales/${locale}`).default
  const mounted = []
  const events = []
  const requests = []
  const exports = {}
  const imports = {
    vue,
    'vue/server-renderer': serverRenderer,
    '~/composables/useInvest': { useInvest },
    '~/utils/savedMiner': savedMiner,
    '~/utils/analytics': analytics
  }
  vm.runInNewContext(returningSource, {
    exports,
    require: name => imports[name],
    ref: vue.ref,
    computed: vue.computed,
    onMounted: hook => mounted.push(hook),
    useSiteLocale: () => ({ copy: vue.shallowRef(copy), formats: vue.shallowRef(formats) }),
    useSavedMiner: page.useSavedMiner,
    useGtag: useGtag ?? (() => ({ gtag: (...args) => events.push(args) })),
    $fetch: (url, options) => { requests.push({ url, options }); return Promise.resolve({ points: POINTS }) },
    AbortSignal,
    Intl,
    window: page.window
  })
  const html = await serverRenderer.renderToString(vue.createSSRApp(exports.default, { market: marketSnapshot, ...props }))
  return { html, mounted, events, requests, copy, formats, analytics }
}

test('without a saved miner, the server and the browser render no returning view', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const page = pageLoad(memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(MINER) }))
    // The server never reads the browser's storage, so a crawler gets an empty placeholder.
    const server = await renderReturning(page, locale)
    assert.equal(server.html, '<!---->', locale)
    assert.equal(server.requests.length, 0)

    // A new visitor: the mount hook finds nothing, sends nothing and loads nothing.
    const fresh = pageLoad(memoryStorage())
    const visit = await renderReturning(fresh, locale)
    await Promise.all(visit.mounted.map(hook => hook()))
    assert.deepEqual([visit.events, visit.requests], [[], []])
    assert.equal((await renderReturning(fresh, locale)).html, '<!---->')
  }
})

test('a returning visitor sees the saved miner\'s latest net payout and the change, dated in UTC, in every language', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const page = pageLoad(memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(MINER) }))
    const first = await renderReturning(page, locale)
    await Promise.all(first.mounted.map(hook => hook()))
    // The recorded series is loaded without anything about the miner in the request.
    assert.equal(first.requests.length, 1)
    assert.equal(first.requests[0].url, '/api/market/history')
    assert.deepEqual(Object.keys(first.requests[0].options), ['signal'])

    const { html, copy, formats } = await renderReturning(page, locale, { points: POINTS })
    const text = html.replace(/<!--[\s\S]*?-->/g, '')
    const has = (value, what) => assert.ok(text.includes(escape(value)), `${locale}: ${what} ${value}`)
    assert.match(html, /data-returning-miner/)
    has(copy.returning.title, 'title')
    has(copy.returning.forget, 'forget button')
    has(copy.returning.latest(formats.date('2026-12-27')), 'latest date')
    assert.match(copy.returning.latest(formats.date('2026-12-27')), /UTC/)
    has(copy.returning.change(formats.date('2026-12-26')), 'previous date')
    has(formats.money(0.2579), 'latest net payout')
    has(`+${formats.money(0.02)}`, 'change')
    has(`+${formats.percent(0.02 / 0.2379)}`, 'relative change')
    has(copy.returning.changeDetails(formats.money(0.2379), formats.date('2026-12-26')), 'previous net payout')
    // A sub-cent change keeps four decimals, and so does the previous day beside it.
    const small = [{ ...POINTS[1], rewardSatPerThDay: 49.9 }, POINTS[2]]
    const smallText = (await renderReturning(page, locale, { points: small })).html
    assert.ok(smallText.includes(escape(`+${formats.money(0.001, 2, 4)}`)), `${locale} small change`)
    assert.ok(smallText.includes(escape(copy.returning.changeDetails(formats.money(0.2569, 4), formats.date('2026-12-26')))), `${locale} small previous`)
    has(copy.returning.latestDetails(formats.number(50), formats.money(100000, 0)), 'day inputs')
    has(copy.returning.miner(15, formats.number(10), new Intl.NumberFormat(formats.language, { style: 'percent', maximumFractionDigits: 2 }).format(0.1)), 'miner')

    // With one recorded day there is no change to show; with none, the view says so.
    const single = (await renderReturning(page, locale, { points: [POINTS[2]] })).html
    assert.ok(single.includes(escape(copy.returning.oneDay)), locale)
    assert.doesNotMatch(single, /data-returning-change/)
    const empty = (await renderReturning(page, locale, { points: [] })).html
    assert.ok(empty.includes(escape(copy.returning.empty)), locale)

    // Forgetting hides the view.
    page.useSavedMiner().forget()
    assert.equal((await renderReturning(page, locale, { points: POINTS })).html, '<!---->')
  }
})

test('the returning view sends one analytics event per visit, without the miner\'s values, once analytics has started', async () => {
  const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(MINER) })
  const session = memoryStorage()
  const first = await renderReturning(pageLoad(local, session), 'en', { points: POINTS })
  await Promise.all(first.mounted.map(hook => hook()))
  // Nothing is queued before the analytics plugin has granted consent.
  assert.deepEqual(first.events, [])
  assert.equal(session.map.size, 0)
  first.analytics.analyticsStarted()
  assert.deepEqual(first.events, [['event', 'returning_miner_view']])

  // A reload in the same visit sends nothing more; a new visit sends it again.
  const reload = await renderReturning(pageLoad(local, session), 'en', { points: POINTS })
  await Promise.all(reload.mounted.map(hook => hook()))
  reload.analytics.analyticsStarted()
  assert.deepEqual(reload.events, [])
  const nextVisit = await renderReturning(pageLoad(local, memoryStorage()), 'en', { points: POINTS })
  nextVisit.analytics.analyticsStarted()
  // Once analytics has started, for example after moving between pages, the event goes out straight away.
  await Promise.all(nextVisit.mounted.map(hook => hook()))
  assert.deepEqual(nextVisit.events, [['event', 'returning_miner_view']])
})

// nuxt-gtag's own browser code, loaded as the page loads it, so the tests below exercise its rule that gtag.js
// is injected only while the dataLayer holds nothing but its own `js` and `config` entries.
function nuxtGtag (window) {
  const runtime = resolve(root, 'node_modules/nuxt-gtag/dist/runtime')
  const load = (file, imports) => {
    const source = typescript.transpileModule(readFileSync(resolve(runtime, file), 'utf8'), { compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 } }).outputText
    const exports = {}
    vm.runInNewContext(source, { exports, require: name => imports[name], window, process: { client: true, server: false }, console })
    return exports
  }
  const scripts = []
  const imports = {
    useHead: head => scripts.push(...head.script.map(script => script.src)),
    useRuntimeConfig: () => ({ public: { gtag: { id: 'G-TEST', config: {} } } })
  }
  const gtag = load('gtag.mjs', {})
  const { useGtag } = load('composables/useGtag.mjs', { '../gtag.mjs': gtag, '#imports': imports })
  // nuxt-gtag's plugin with `initialConsent: false`: the queue starts, the script waits for consent.
  gtag.initGtag({ id: 'G-TEST', config: {} })
  return { useGtag, scripts, queued: () => [...window.dataLayer].map(entry => entry[0] === 'event' ? [...entry] : entry[0]) }
}

// Loads the page as a browser does: nuxt-gtag starts its queue, the page mounts, then the analytics plugin runs
// once Nuxt is ready.
async function visitWithAnalytics (local, session) {
  const page = pageLoad(local, session)
  const gtag = nuxtGtag(page.window)
  const analytics = loadModule('utils/analytics')
  const ready = []
  const plugin = loadModule('plugins/analytics.client', { defineNuxtPlugin: setup => setup, onNuxtReady: callback => ready.push(callback), useGtag: gtag.useGtag }, { '@vercel/analytics': { inject: () => {} }, '~/utils/analytics': analytics })
  plugin.default({ runWithContext: callback => callback() })
  const view = await renderReturning(page, 'en', { points: POINTS }, { analytics, useGtag: gtag.useGtag })
  await Promise.all(view.mounted.map(hook => hook()))
  const beforeReady = { scripts: [...gtag.scripts], queued: gtag.queued() }
  for (const callback of ready) { callback() }
  return { beforeReady, scripts: gtag.scripts, queued: gtag.queued() }
}

test('a returning visit still loads gtag.js and queues exactly one returning_miner_view after consent', async () => {
  const script = 'https://www.googletagmanager.com/gtag/js?id=G-TEST'
  const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(MINER) })
  const session = memoryStorage()
  const back = await visitWithAnalytics(local, session)
  assert.deepEqual(back.beforeReady, { scripts: [], queued: ['js', 'config'] })
  assert.deepEqual(back.scripts, [script])
  assert.deepEqual(back.queued, ['js', 'config', ['event', 'returning_miner_view']])

  // A reload in the same visit loads gtag.js and sends no second event.
  const reload = await visitWithAnalytics(local, session)
  assert.deepEqual([reload.scripts, reload.queued], [[script], ['js', 'config']])

  // A new visitor's requests are unchanged: gtag.js with its page_view, and no returning event.
  const fresh = await visitWithAnalytics(memoryStorage(), memoryStorage())
  assert.deepEqual([fresh.scripts, fresh.queued], [[script], ['js', 'config']])

  // The rule this guards against: anything queued before consent and nuxt-gtag injects no gtag.js.
  const window = {}
  const early = nuxtGtag(window)
  window.dataLayer.push(['event', 'returning_miner_view'])
  early.useGtag().grantConsent()
  assert.deepEqual(early.scripts, [])
})

test('while the recorded series loads, the view already names the saved miner', async () => {
  const page = pageLoad(memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(MINER) }))
  const { mounted } = await renderReturning(page, 'en')
  await Promise.all(mounted.map(hook => hook()))
  const { html, copy } = await renderReturning(page, 'en')
  assert.ok(html.includes(escape(copy.returning.loading)))
  assert.match(html, /15 W \/ TH · 10 TH · 10% discount/)
})

function escape (value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
