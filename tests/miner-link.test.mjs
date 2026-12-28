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

const routes = loadModule('data/locales/routes')
const { HOME_PATHS, UPGRADE_PATHS } = routes
const { localeFormats } = loadModule('data/locales/format')
const gomining = loadModule('data/gomining')
const { marketSnapshot } = gomining
const cache = loadModule('data/cache')
const useInvestModule = loadModule('composables/useInvest')
const { useInvest } = useInvestModule
const upgradeLocales = loadModule('data/locales/upgrade')
const minerLinkLocales = loadModule('data/locales/miner-link')
const { minerLinkCopy } = minerLinkLocales
const minerLink = loadModule('utils/minerLink')
const { readMinerLink, minerLinkUrl, copyText, EXAMPLE_MINER } = minerLink
const { SAVED_MINER_KEY, serializeMiner } = loadModule('utils/savedMiner')

const LOCALES = Object.keys(routes.LOCALES)
const invest = useInvest(() => marketSnapshot)
const LIMITS = { minEfficiency: invest.minEfficiency(), maxEfficiency: invest.maxEfficiency(), maxPower: invest.maxPower() }
const SAVED = { efficiency: 18, power: 7, discount: 3 }

test('a link sets each miner field it carries within the calculator\'s bounds', () => {
  assert.deepEqual({ ...readMinerLink({ power: '48', efficiency: '15', discount: '10' }, LIMITS) }, { efficiency: 15, power: 48, discount: 10 })
  // The edges of every bound, a fractional discount and stray spaces are all readable.
  assert.deepEqual({ ...readMinerLink({ power: String(LIMITS.maxPower), efficiency: String(LIMITS.minEfficiency), discount: '100' }, LIMITS) },
    { efficiency: LIMITS.minEfficiency, power: LIMITS.maxPower, discount: 100 })
  assert.deepEqual({ ...readMinerLink({ power: ' 1 ', efficiency: String(LIMITS.maxEfficiency), discount: '12.5' }, LIMITS) },
    { efficiency: LIMITS.maxEfficiency, power: 1, discount: 12.5 })
  assert.deepEqual({ ...readMinerLink({ discount: '0' }, LIMITS) }, { discount: 0 })
  // A partial link sets only what it carries; the page keeps its defaults for the rest.
  assert.deepEqual({ ...readMinerLink({ power: '1024' }, LIMITS) }, { power: 1024 })
})

test('a value outside the bounds or that cannot be read is ignored, and a link with none left is no link', () => {
  const bad = {
    efficiency: [String(LIMITS.minEfficiency - 1), String(LIMITS.maxEfficiency + 1), '15.5', '15w', 'fifteen'],
    power: ['0', String(LIMITS.maxPower + 1), '1.5', '-5', '48th', '1e2', '0x10'],
    discount: ['100.01', '-1', '12,5', '10%', 'Infinity', 'NaN', '.5', '']
  }
  for (const [key, values] of Object.entries(bad)) {
    for (const value of values) {
      assert.equal(readMinerLink({ [key]: value }, LIMITS), null, `${key}=${value}`)
      // The usable values beside it still apply.
      const others = { power: '48', efficiency: '15', discount: '10' }
      const link = readMinerLink({ ...others, [key]: value }, LIMITS)
      assert.equal(Object.hasOwn(link, key), false, `${key}=${value} with others`)
      assert.equal(Object.keys(link).length, 2)
    }
  }
  // A repeated parameter has no single reading, and other parameters are not a miner.
  assert.equal(readMinerLink({ power: ['48', '96'] }, LIMITS), null)
  assert.equal(readMinerLink({}, LIMITS), null)
  assert.equal(readMinerLink({ utm_source: 'chatgpt.com', size: '16' }, LIMITS), null)
})

test('the copied link opens the same miner on the same localized page', () => {
  for (const locale of LOCALES) {
    for (const path of [HOME_PATHS[locale], UPGRADE_PATHS[locale]]) {
      for (const miner of [EXAMPLE_MINER, { efficiency: 12, power: 1, discount: 12.5 }, { efficiency: 20, power: LIMITS.maxPower, discount: 0 }]) {
        const link = minerLinkUrl(path, miner)
        const url = new URL(link)
        assert.equal(url.origin, 'https://gmt.guru')
        assert.equal(url.pathname, path)
        assert.equal(url.search, `?power=${miner.power}&efficiency=${miner.efficiency}&discount=${miner.discount}`)
        assert.deepEqual({ ...readMinerLink(Object.fromEntries(url.searchParams), LIMITS) }, { ...miner })
        assert.equal(routes.findLocalizedPage(url.pathname).locale, locale)
      }
    }
  }
})

test('copying reports whether the clipboard took the link', async () => {
  const written = []
  assert.equal(await copyText({ writeText: async (text) => { written.push(text) } }, 'https://gmt.guru/?power=48'), true)
  assert.deepEqual(written, ['https://gmt.guru/?power=48'])
  assert.equal(await copyText({ writeText: () => Promise.reject(new Error('NotAllowedError')) }, 'x'), false)
  assert.equal(await copyText({ writeText: () => { throw new Error('SecurityError') } }, 'x'), false)
  assert.equal(await copyText(undefined, 'x'), false)
})

function compile (file, id) {
  const { descriptor } = parse(readFileSync(resolve(root, file), 'utf8'), { filename: file })
  const { content } = compileScript(descriptor, { id, inlineTemplate: true, templateOptions: { ssr: true } })
  return typescript.transpileModule(content.replace('import.meta.server', 'true'), { compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 } }).outputText
}

function memoryStorage (entries = {}) {
  const map = new Map(Object.entries(entries))
  return { map, getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key) }
}

// The saved-miner composable with Nuxt's useState, for one page load in a browser with `local` as localStorage.
function pageLoad (local) {
  const store = new Map()
  const useState = (key, init) => {
    if (!store.has(key)) { store.set(key, vue.ref(init())) }
    return store.get(key)
  }
  const { useSavedMiner } = loadModule('composables/useSavedMiner', { useState, window: { localStorage: local } })
  return { useSavedMiner }
}

test('while a link\'s miner is on screen, the saved miner is not restored and stays until the visitor types', () => {
  const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(SAVED) })
  const page = pageLoad(local).useSavedMiner()
  page.linked.value = true
  assert.equal(page.restore(LIMITS), null)
  assert.equal(page.miner.value, null)
  assert.equal(page.returning.value, false)
  assert.equal(local.map.get(SAVED_MINER_KEY), serializeMiner(SAVED))
  // Once the link's form is gone (another page in the same app), the saved miner is found again.
  page.linked.value = false
  assert.deepEqual({ ...page.restore(LIMITS) }, SAVED)
  assert.equal(page.returning.value, true)

  // Typing on a page opened from a link saves what was typed, as on any other visit.
  const typed = pageLoad(local).useSavedMiner()
  typed.linked.value = true
  typed.restore(LIMITS)
  typed.save({ efficiency: 15, power: 48, discount: 10 })
  assert.deepEqual(JSON.parse(local.map.get(SAVED_MINER_KEY)), { v: 1, efficiency: 15, power: 48, discount: 10 })
})

const EMPTY = { render: () => null }
// The button's disabled attribute, not the disabled: variants in its classes.
const DISABLED = /<button[^>]*\sdisabled(?:\s|>)/
// The copy control on its own, with the icon it shows stubbed.
const renderCopyControl = (component, props) => {
  const app = vue.createSSRApp(component, props)
  app.component('AppIcon', EMPTY)
  return serverRenderer.renderToString(app)
}

const nftSource = compile('components/NFTCalculatorForm.vue', 'nft-form')
const copySource = compile('components/MinerLinkCopy.vue', 'miner-link-copy')

function minerLinkComponent (locale) {
  const exports = {}
  vm.runInNewContext(copySource, {
    exports,
    require: name => ({ vue, 'vue/server-renderer': serverRenderer, '~/data/locales/miner-link': minerLinkLocales, '~/utils/minerLink': minerLink })[name],
    ref: vue.ref,
    computed: vue.computed,
    watch: vue.watch,
    useSiteLocale: () => ({ locale: vue.computed(() => locale) }),
    navigator: {}
  })
  return exports.default
}

const inputValues = html => Object.fromEntries([...html.matchAll(/<input id="([^"]+)" value="([^"]*)"/g)].map(([, id, value]) => [id, value]))

// Renders the homepage NFT calculator as the server does, then runs its mount hooks as the browser would.
async function renderNft (locale, link, local = memoryStorage()) {
  const page = pageLoad(local)
  const mounted = []
  const exports = {}
  vm.runInNewContext(nftSource, {
    exports,
    require: name => ({ vue, 'vue/server-renderer': serverRenderer, '~/composables/useInvest': useInvestModule, '~/data/locales/routes': routes })[name],
    ref: vue.ref,
    computed: vue.computed,
    watch: vue.watch,
    watchEffect: vue.watchEffect,
    onMounted: hook => mounted.push(hook),
    onBeforeUnmount () {},
    useSiteLocale: () => ({ locale: vue.computed(() => locale), copy: vue.shallowRef(loadModule(`data/locales/${locale}`).default), formats: vue.shallowRef(localeFormats(locale)) }),
    useUpgradeOffer: () => ({ percentOff: vue.ref(0) }),
    useSavedMiner: page.useSavedMiner
  })
  const app = vue.createSSRApp(exports.default, { btcPrice: 100000, reward: 50, market: marketSnapshot, link })
  app.component('BaseInput', { props: ['id', 'modelValue'], template: '<input :id="id" :value="modelValue">' })
  app.component('CalculatorResults', { inheritAttrs: false, props: ['result'], template: '<output>{{ result && result.profit }}</output>' })
  app.component('AppIcon', EMPTY)
  app.component('MinerLinkCopy', minerLinkComponent(locale))
  const html = await serverRenderer.renderToString(app)
  mounted.forEach(hook => hook())
  return { html, saved: page.useSavedMiner() }
}

test('the NFT calculator renders a link\'s miner on the server and keeps the saved one out of that load', async () => {
  for (const locale of LOCALES) {
    const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(SAVED) })
    const { html, saved } = await renderNft(locale, { efficiency: 13, power: 48, discount: 10 }, local)
    assert.deepEqual(inputValues(html), { 'nft-efficiency': '13', 'nft-power': '48', 'nft-discount': '10' }, locale)
    const expected = useInvest(() => marketSnapshot).nftProfitCalculator(13, 48, 10, 50, 100000).profit
    assert.ok(html.includes(`<output>${expected}</output>`), `${locale} estimate`)
    assert.equal(saved.linked.value, true)
    assert.equal(saved.miner.value, null)
    assert.equal(saved.returning.value, false)
    assert.equal(local.map.get(SAVED_MINER_KEY), serializeMiner(SAVED))
    assert.ok(!html.includes('data-saved-miner-note'))
    // The copy control offers this miner's link on the localized homepage.
    assert.ok(html.includes(minerLinkCopy[locale].copy), `${locale} copy control`)
    assert.ok(html.includes(minerLinkUrl(HOME_PATHS[locale], EXAMPLE_MINER).replace(/&/g, '&amp;')), `${locale} example`)

    // A partial link keeps the defaults for what it leaves out.
    const partial = await renderNft(locale, { power: 1024 })
    assert.deepEqual(inputValues(partial.html), { 'nft-efficiency': '15', 'nft-power': '1024', 'nft-discount': '10' })
  }
})

test('without a link the NFT calculator starts as before and the saved miner is restored on mount', async () => {
  const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(SAVED) })
  const { html, saved } = await renderNft('en', null, local)
  assert.deepEqual(inputValues(html), { 'nft-efficiency': '15', 'nft-power': '1', 'nft-discount': '10' })
  assert.equal(saved.linked.value, false)
  assert.deepEqual({ ...saved.miner.value }, SAVED)
  assert.equal(saved.returning.value, true)
})

test('the copy control is disabled while the fields cannot be calculated, and shows the example in every language', async () => {
  for (const locale of LOCALES) {
    const component = minerLinkComponent(locale)
    const valid = await renderCopyControl(component, { id: 'x', path: UPGRADE_PATHS[locale], miner: EXAMPLE_MINER })
    const copy = minerLinkCopy[locale]
    assert.doesNotMatch(valid, DISABLED)
    assert.ok(!valid.includes(copy.invalid))
    assert.ok(valid.includes(`<code class="font-sans text-label [overflow-wrap:anywhere]">https://gmt.guru${UPGRADE_PATHS[locale]}?power=48&amp;efficiency=15&amp;discount=10</code>`), locale)
    // The example is text, not a link crawlers would follow.
    assert.ok(!/<a\b/.test(valid))
    const invalid = await renderCopyControl(component, { id: 'x', path: UPGRADE_PATHS[locale], miner: null })
    assert.match(invalid, DISABLED)
    assert.ok(invalid.includes(copy.invalid))
  }
})

// `local` is the visitor's localStorage. The server never reads it, so it must not change the HTML.
async function renderUpgrade (locale, query, local = memoryStorage()) {
  const exports = {}
  const { useSavedMiner } = pageLoad(local)
  const { useRememberedMiner } = loadModule('composables/useRememberedMiner', {
    ref: vue.ref,
    computed: vue.computed,
    watch: vue.watch,
    onMounted: vue.onMounted,
    onBeforeUnmount: vue.onBeforeUnmount,
    useSavedMiner
  })
  const source = compile('pages/upgrade-calculator.vue', 'upgrade-page')
  vm.runInNewContext(source, {
    exports,
    require: name => ({
      vue,
      'vue/server-renderer': serverRenderer,
      '~/composables/useInvest': useInvestModule,
      '~/data/cache': cache,
      '~/data/gomining': gomining,
      '~/data/locales/routes': routes,
      '~/data/locales/upgrade': upgradeLocales,
      '~/data/locales/protection': loadModule('data/locales/protection'),
      '~/utils/minerLink': minerLink
    })[name],
    ref: vue.ref,
    computed: vue.computed,
    useSiteLocale: () => ({ locale: vue.computed(() => locale), formats: vue.computed(() => localeFormats(locale)), copy: vue.computed(() => loadModule(`data/locales/${locale}`).default) }),
    useRememberedMiner,
    usePageMeta () {},
    useRoute: () => ({ query }),
    useFetch: async () => ({ data: vue.shallowRef(marketSnapshot) }),
    useRequestEvent: () => ({ node: { res: { setHeader () {} } } }),
    useUpgradeOffer: () => ({ percentOff: vue.ref(0) })
  })
  const app = vue.createSSRApp(exports.default)
  app.component('BaseInput', { props: ['id', 'modelValue'], template: '<input :id="id" :value="modelValue">' })
  app.component('UpgradeOfferNote', EMPTY)
  app.component('RewardProtectionNote', EMPTY)
  // Renders nothing on the server, as tests/saved-miner.test.mjs checks for the real component.
  app.component('ReturningMiner', EMPTY)
  app.component('UpgradeOptionsTable', { props: ['options'], template: '<table :data-rows="options.length"></table>' })
  app.component('MinerLinkCopy', minerLinkComponent(locale))
  app.component('AppIcon', EMPTY)
  return serverRenderer.renderToString(app)
}

test('the upgrade calculator opens from a link in every language and ignores what it cannot use', async () => {
  for (const locale of LOCALES) {
    const linked = await renderUpgrade(locale, { power: '48', efficiency: '17', discount: '12.5', utm_source: 'chatgpt.com' })
    assert.deepEqual(inputValues(linked), { 'upgrade-efficiency': '17', 'upgrade-power': '48', 'upgrade-discount': '12.5' }, locale)
    assert.ok(linked.includes(minerLinkCopy[locale].copy))
    assert.ok(linked.includes(`https://gmt.guru${UPGRADE_PATHS[locale]}?power=48&amp;efficiency=15&amp;discount=10`))

    const plain = await renderUpgrade(locale, {})
    const defaults = { 'upgrade-efficiency': String(LIMITS.maxEfficiency), 'upgrade-power': '128', 'upgrade-discount': '10' }
    assert.deepEqual(inputValues(plain), defaults)
    // Unusable values leave the page exactly as it renders without them.
    assert.equal(await renderUpgrade(locale, { power: '0', efficiency: '99', discount: 'abc' }), plain)
    assert.deepEqual(inputValues(await renderUpgrade(locale, { power: '64', efficiency: '11' })), { ...defaults, 'upgrade-power': '64' })
  }
})

test('the upgrade calculator\'s server HTML is the same with or without a saved miner, in every language', async () => {
  for (const locale of LOCALES) {
    const local = memoryStorage({ [SAVED_MINER_KEY]: serializeMiner(SAVED) })
    const plain = await renderUpgrade(locale, {})
    assert.equal(await renderUpgrade(locale, {}, local), plain, locale)
    assert.doesNotMatch(plain, /data-saved-miner-note|data-returning-miner/)
    const linked = { power: '48', efficiency: '17', discount: '12.5' }
    assert.equal(await renderUpgrade(locale, linked, local), await renderUpgrade(locale, linked), locale)
    // Rendering reads and writes nothing in the visitor's storage.
    assert.deepEqual([...local.map], [[SAVED_MINER_KEY, serializeMiner(SAVED)]])
  }
})
