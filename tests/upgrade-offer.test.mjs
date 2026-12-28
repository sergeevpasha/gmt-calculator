import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import vm from 'node:vm'
import typescript from 'typescript'
import { computed, createSSRApp, h, ref, shallowRef } from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import { loadModule, root } from './load-module.mjs'

const { localeFormats } = loadModule('data/locales/format')
const { LOCALES } = loadModule('data/locales/routes')
const { marketSnapshot } = loadModule('data/gomining')
const { UPGRADE_OFFERS, activeUpgradeOffer, msUntilOfferChange } = loadModule('data/offers')
const { discountedUpgradeCost, useInvest } = loadModule('composables/useInvest')
const { efficiencyUpgradeCost, upgradeOptions } = useInvest(() => marketSnapshot)

const BEFORE = Date.parse('2026-12-22T14:59:59.999Z')
const START = Date.parse('2026-12-22T15:00:00Z')
const DURING = Date.parse('2026-12-24T12:00:00Z')
const END = Date.parse('2027-01-04T15:00:00Z')
const AFTER = Date.parse('2027-01-05T09:30:00Z')

// The card's examples at the December 23 rates: list cost and payback, then with NY2027.
const EXAMPLES = [
  { power: 1, from: 20, to: 19, discount: 0, list: [1.1, 917], code: [0.83, 692] },
  { power: 1, from: 20, to: 12, discount: 0, list: [13.5, 1407], code: [10.13, 1056] },
  { power: 100, from: 20, to: 15, discount: 20, list: [550, 1146], code: [412.5, 860] },
  { power: 100, from: 20, to: 12, discount: 20, list: [1350.1, 1758], code: [1012.58, 1319] },
  { power: 1, from: 15, to: 14, discount: 10, list: [2.67, 2473], code: [2, 1852] }
]

function compile (file, id) {
  const { descriptor } = parse(readFileSync(resolve(root, file), 'utf8'))
  const { content } = compileScript(descriptor, { id, inlineTemplate: true, templateOptions: { ssr: true } })
  return typescript.transpileModule(content, { compilerOptions: { module: typescript.ModuleKind.CommonJS } }).outputText
}
const tableSource = compile('components/UpgradeOptionsTable.vue', 'upgrade-table')
const noteSource = compile('components/UpgradeOfferNote.vue', 'upgrade-offer-note')

const nodeRequire = createRequire(import.meta.url)
function component (source, globals) {
  const exports = {}
  // The app's own modules load through loadModule, as Nuxt resolves `~/`.
  const require = name => name.startsWith('~/') ? loadModule(name.slice(2)) : nodeRequire(name)
  vm.runInNewContext(source, { exports, require, ...globals })
  return exports.default
}

// One page load: Nuxt's useState store, the clock, and the hooks and timers the browser would run.
function pageLoad (clock) {
  const page = { clock, store: new Map(), mounted: [], timers: [] }
  class PageDate extends Date { static now () { return page.clock } }
  page.useUpgradeOffer = loadModule('composables/useUpgradeOffer', {
    Date: PageDate,
    computed,
    useState: (key, init) => {
      if (!page.store.has(key)) { page.store.set(key, ref(init())) }
      return page.store.get(key)
    },
    onMounted: hook => page.mounted.push(hook),
    onBeforeUnmount: () => {},
    setTimeout: (callback, wait) => page.timers.push({ callback, wait }),
    clearTimeout: () => {},
    document: { visibilityState: 'visible', addEventListener () {}, removeEventListener () {} }
  }).useUpgradeOffer
  // The browser takes over a page the server (or the CDN) rendered at an earlier time.
  page.hydrateAt = (time) => {
    page.clock = time
    page.mounted.forEach(hook => hook())
  }
  return page
}

async function render (page, locale, example, showMinerValue) {
  const formats = localeFormats(locale)
  const copy = loadModule(`data/locales/${locale}`).default
  const useSiteLocale = () => ({ formats: shallowRef(formats), copy: shallowRef(copy), locale: shallowRef(locale) })
  const { percentOff } = page.useUpgradeOffer()
  const Note = component(noteSource, { useSiteLocale, useUpgradeOffer: page.useUpgradeOffer, computed })
  const Table = component(tableSource, { useSiteLocale, computed })
  const options = upgradeOptions(example.from, example.power, example.discount, percentOff.value)
    .filter(option => option.efficiency === example.to)
  const html = await renderToString(createSSRApp({ render: () => [h(Note), h(Table, { options, showMinerValue })] }))
  // Each cell's text, without the comment Vue leaves for a second payback line it does not show.
  const cells = Array.from(html.matchAll(/<td[^>]*>(.*?)<\/td>/gs), match => match[1].replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').trim())
  const note = html.match(/<div[^>]*data-upgrade-offer[^>]*>[\s\S]*?<\/div>/)?.[0] ?? null
  return { cells, note, formats, copy }
}

const expectedCells = ({ formats, copy }, [cost, days]) => [formats.money(cost), `${formats.number(days, 0)} ${copy.results.days}`]
// Cost and payback; between them are the fee saving and what the upgrade adds to the received payout.
const priceCells = ({ cells }) => [cells[0], cells[3]]

test('the offer is one data entry with its code, percentage, start, end and post', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(UPGRADE_OFFERS)), [{
    code: 'NY2027',
    percentOff: 25,
    startsAt: '2026-12-22T15:00:00Z',
    endsAt: '2027-01-04T15:00:00Z',
    url: 'https://gomining.com/blog/next-bitcoin-cycle-energy-efficiency'
  }])
  // Nothing else in the app names the code or its dates.
  const files = ['components', 'composables', 'pages', 'data/locales', 'server', 'utils']
    .flatMap(dir => readdirSync(resolve(root, dir), { recursive: true }).map(file => join(dir, file)))
    .filter(file => /\.(ts|vue)$/.test(file))
  for (const file of files) {
    assert.doesNotMatch(readFileSync(resolve(root, file), 'utf8'), /NY2027|2027-01-04|next-bitcoin-cycle/, file)
  }
})

test('the offer runs from its start up to, not including, its end', () => {
  assert.equal(activeUpgradeOffer(BEFORE), null)
  assert.equal(activeUpgradeOffer(START).code, 'NY2027')
  assert.equal(activeUpgradeOffer(DURING).code, 'NY2027')
  assert.equal(activeUpgradeOffer(END - 1).code, 'NY2027')
  assert.equal(activeUpgradeOffer(END), null)
  assert.equal(activeUpgradeOffer(AFTER), null)
  assert.equal(msUntilOfferChange(BEFORE), 1)
  assert.equal(msUntilOfferChange(DURING), END - DURING)
  assert.equal(msUntilOfferChange(END), null)
})

test('the code takes its percentage off the list cost, rounded half-up to the cent', () => {
  assert.equal(discountedUpgradeCost(1.1, 25), 0.83)
  assert.equal(discountedUpgradeCost(13.5, 25), 10.13)
  assert.equal(discountedUpgradeCost(1350.1, 25), 1012.58)
  assert.equal(discountedUpgradeCost(2.67, 25), 2)
  assert.equal(discountedUpgradeCost(550, 25), 412.5)
  assert.equal(discountedUpgradeCost(0.01, 25), 0.01)
  assert.equal(discountedUpgradeCost(0.02, 25), 0.02)
  assert.equal(discountedUpgradeCost(9.99, 0), 9.99)
  assert.equal(discountedUpgradeCost(0, 25), 0)
  for (const { power, from, to, discount, list, code } of EXAMPLES) {
    const [listed] = upgradeOptions(from, power, discount).filter(option => option.efficiency === to)
    const [offered] = upgradeOptions(from, power, discount, 25).filter(option => option.efficiency === to)
    assert.deepEqual([listed.cost, listed.listCost, listed.paybackDays], [list[0], list[0], list[1]])
    assert.deepEqual([offered.cost, offered.listCost, offered.paybackDays], [code[0], list[0], code[1]])
    // The daily saving, the miner value and GoMining's list rates do not change.
    assert.equal(offered.savingPerDay, listed.savingPerDay)
    assert.equal(offered.minerValue, listed.minerValue)
    assert.equal(efficiencyUpgradeCost(from, to, power), list[0])
  }
})

test('during the offer both tables price upgrades with the code by default, in every language', async () => {
  for (const locale of Object.keys(LOCALES)) {
    for (const showMinerValue of [false, true]) {
      for (const example of EXAMPLES) {
        const page = pageLoad(DURING)
        const server = await render(page, locale, example, showMinerValue)
        assert.deepEqual(priceCells(server), expectedCells(server, example.code), `${locale} ${JSON.stringify(example)}`)
        assert.match(server.note, /NY2027/)
        assert.match(server.note, /href="https:\/\/gomining\.com\/blog\/next-bitcoin-cycle-energy-efficiency"/)
        assert.ok(server.note.includes(server.copy.upgradeTable.showListPrices), locale)
        assert.ok(server.note.includes(server.formats.date('2027-01-04T15:00:00Z', { day: 'numeric', month: 'long', year: 'numeric' })), locale)
        assert.match(server.note, /15:00/)

        // The browser hydrates the same state, so the first HTML and the interactive table agree.
        page.hydrateAt(DURING + 60000)
        const hydrated = await render(page, locale, example, showMinerValue)
        assert.deepEqual(hydrated.cells, server.cells)
        assert.equal(hydrated.note, server.note)

        // One click switches to list prices and back.
        page.store.get('upgrade-offer-list-prices').value = true
        const listed = await render(page, locale, example, showMinerValue)
        assert.deepEqual(priceCells(listed), expectedCells(listed, example.list))
        assert.ok(listed.note.includes(listed.copy.upgradeTable.applyCode('NY2027')), locale)
        page.store.get('upgrade-offer-list-prices').value = false
        assert.deepEqual((await render(page, locale, example, showMinerValue)).cells, server.cells)
      }
    }
  }
})

test('the English note states the code, the saving, checkout and the end time', async () => {
  const { note, cells } = await render(pageLoad(DURING), 'en', EXAMPLES[0], true)
  assert.deepEqual([cells[0], cells[3]], ['$0.83', '692 days'])
  assert.match(note, /GoMining&#39;s code NY2027 takes 25% off efficiency upgrades until January 4, 2027 15:00 UTC\. Enter it at checkout\./)
})

test('before the start and from the end, both tables show list prices without the note', async () => {
  for (const clock of [BEFORE, END, AFTER]) {
    for (const locale of Object.keys(LOCALES)) {
      for (const showMinerValue of [false, true]) {
        for (const example of EXAMPLES) {
          const page = pageLoad(clock)
          const server = await render(page, locale, example, showMinerValue)
          assert.equal(server.note, null)
          assert.deepEqual(priceCells(server), expectedCells(server, example.list), `${locale} at ${new Date(clock).toISOString()}`)
        }
      }
    }
  }
})

test('a copy rendered during the offer drops the discount once it loads after the end', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const page = pageLoad(END - 1000)
    const cached = await render(page, locale, EXAMPLES[3], true)
    assert.deepEqual(priceCells(cached), expectedCells(cached, EXAMPLES[3].code))
    page.hydrateAt(AFTER)
    const loaded = await render(page, locale, EXAMPLES[3], true)
    assert.equal(loaded.note, null)
    assert.deepEqual(priceCells(loaded), expectedCells(loaded, EXAMPLES[3].list))
  }
})

test('an open page drops the discount when the offer ends, and gains it when it starts', async () => {
  const page = pageLoad(DURING)
  page.useUpgradeOffer()
  page.hydrateAt(DURING)
  assert.equal(page.timers.at(-1).wait, END - DURING)
  page.clock = END
  page.timers.at(-1).callback()
  const ended = await render(page, 'en', EXAMPLES[0], false)
  assert.equal(ended.note, null)
  assert.deepEqual(priceCells(ended), ['$1.10', '917 days'])

  const early = pageLoad(BEFORE)
  early.useUpgradeOffer()
  early.hydrateAt(BEFORE)
  assert.equal(early.timers.at(-1).wait, 1)
  early.clock = START
  early.timers.at(-1).callback()
  assert.deepEqual(priceCells(await render(early, 'en', EXAMPLES[0], false)), ['$0.83', '692 days'])
  assert.equal(early.timers.at(-1).wait, END - START)
})
