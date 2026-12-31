import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import typescript from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as serverRenderer from 'vue/server-renderer'
import { loadModule } from './load-module.mjs'

const gomining = loadModule('data/gomining')
const { marketSnapshot, normalizeMarket, parseSnapshot } = gomining
const aiMiner = loadModule('utils/aiMiner')
const { AI_CREDIT_RATE, aiCreditsPerDay, estimateAiMiner, netPerTfDayToPayBack, TERM_DAYS_PER_MONTH } = aiMiner
const aiMinerLocales = loadModule('data/locales/ai-miner')
const { aiCreditSources, aiMinerCopy, aiMinerSources } = aiMinerLocales
const routes = loadModule('data/locales/routes')
const { AI_MINER_PATHS, findLocalizedPage } = routes
const { localeFormats } = loadModule('data/locales/format')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const cache = loadModule('data/cache')
const maintenance = loadModule('utils/maintenance')

const LOCALES = ['en', 'de', 'es', 'pt', 'fr', 'it', 'pl']
const snapshot = JSON.parse(readFileSync(new URL('../data/gomining-snapshot.json', import.meta.url), 'utf8'))

// The catalog rows GoMining returned on 28 December 2026, as find-all-generative sends them.
const row = (power, priceUsdt, nftType, energyEfficiency = nftType === 'ai-miner' ? 0.43 : 12) =>
  ({ id: power, power, energyEfficiency, level: 1, priceGmt: 1, priceUsdt, metaData: { type: 'general', nftType }, promocompaniesConfig: {} })
const aiRows = [
  [1, 23.99], [2, 47.99], [4, 93.99], [8, 186.99], [16, 371.99], [32, 738.99], [48, 1101.99], [64, 1461.99],
  [96, 2181.99], [128, 2893.99], [192, 4318.99], [256, 5728.99], [384, 8549.99], [512, 11342.99], [768, 16927.99],
  [1024, 22455.99], [1536, 33513.99], [2560, 55574.99], [3584, 77410.99], [5000, 107449.99]
].map(([power, price]) => row(power, price, 'ai-miner'))
const rawCatalog = { ...snapshot, presets: [...snapshot.presets.map(preset => ({ ...preset, metaData: { nftType: 'miner' } })), ...aiRows] }

// GoMining's app computes a deal card this way (app.gomining.com, the AI miner offer economics).
function goMiningDealCard (economics, miner, discount) {
  const payout = economics.payoutPerUnitUsd * miner.power
  const electricity = economics.c1PerKwhUsd * miner.energyEfficiency * 24 / 1e3 * miner.power
  const service = economics.c2PerUnitUsd * miner.power
  const maintenance = (electricity + service) * (1 - discount)
  const net = Math.max(0, payout - maintenance)
  return { payout, maintenance, net, roi: net * 365 / miner.priceUsd }
}

// The worked example in the pull request: GoMining's 128 TF miner under an example deal.
const exampleMiner = { power: 128, priceUsd: 2893.99, wattsPerTf: 0.43 }
const exampleDeal = { rateUsdPerTfDay: 0.035, energyRateUsdPerKwh: 0.05, serviceUsdPerTfDay: 0.0025, discountPercent: 5, termMonths: 24 }
// Values built inside loadModule's context have that context's prototypes, so compare them as plain data.
const plain = value => JSON.parse(JSON.stringify(value))
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} != ${expected}`)

test('the worked example matches the formula GoMining publishes and its app uses', () => {
  const estimate = estimateAiMiner(exampleMiner, exampleDeal)
  close(estimate.payout, 4.48, 'payout')
  close(estimate.electricity, 0.066048, 'electricity')
  close(estimate.service, 0.32, 'service')
  close(estimate.discount, 0.0193024, 'discount')
  close(estimate.maintenance, 0.3667456, 'maintenance')
  close(estimate.net, 4.1132544, 'net')
  close(estimate.annualRoiPercent, 4.1132544 * 365 / 2893.99 * 100, 'roi')
  assert.equal(estimate.paybackDays, 704)
  close(estimate.term.days, 730, 'term days')
  close(estimate.term.net, 4.1132544 * 730, 'term net')
  assert.ok(estimate.term.priceShare > 1)

  for (const discount of [0, 5, 37.5, 100]) {
    for (const [rate, c1, c2] of [[0.035, 0.05, 0.0025], [0.001, 0.08, 0.004], [0, 0.05, 0.001], [0.2, 0, 0]]) {
      for (const power of [1, 16, 5000]) {
        const miner = { power, priceUsd: 23.99 * power, wattsPerTf: 0.43 }
        const ours = estimateAiMiner(miner, { rateUsdPerTfDay: rate, energyRateUsdPerKwh: c1, serviceUsdPerTfDay: c2, discountPercent: discount })
        const theirs = goMiningDealCard({ payoutPerUnitUsd: rate, c1PerKwhUsd: c1, c2PerUnitUsd: c2 }, { ...miner, energyEfficiency: 0.43 }, discount / 100)
        close(ours.payout, theirs.payout, 'payout')
        close(ours.maintenance, theirs.maintenance, 'maintenance')
        close(ours.net, theirs.net, 'net')
        close(ours.annualRoiPercent, theirs.roi * 100, 'roi')
      }
    }
  }
})

test('a deal that maintenance outweighs never pays back, and bad input yields no estimate', () => {
  const losing = estimateAiMiner(exampleMiner, { ...exampleDeal, rateUsdPerTfDay: 0.001 })
  assert.equal(losing.net, 0)
  assert.equal(losing.annualRoiPercent, 0)
  assert.equal(losing.paybackDays, null)
  assert.equal(losing.term.priceShare, 0)
  assert.equal(estimateAiMiner(exampleMiner, { ...exampleDeal, termMonths: undefined }).term, null)
  assert.equal(estimateAiMiner(exampleMiner, { ...exampleDeal, discountPercent: 100 }).net, 4.48)
  for (const deal of [{ discountPercent: 101 }, { discountPercent: -1 }, { rateUsdPerTfDay: NaN }, { serviceUsdPerTfDay: -0.1 }, { termMonths: 0 }, { energyRateUsdPerKwh: Infinity }]) {
    assert.equal(estimateAiMiner(exampleMiner, { ...exampleDeal, ...deal }), null, JSON.stringify(deal))
  }
  for (const miner of [{ power: 0 }, { priceUsd: 0 }, { power: NaN }, { wattsPerTf: -1 }]) {
    assert.equal(estimateAiMiner({ ...exampleMiner, ...miner }, exampleDeal), null, JSON.stringify(miner))
  }
  assert.equal(TERM_DAYS_PER_MONTH * 12, 365)
  close(netPerTfDayToPayBack({ power: 1, priceUsd: 23.99 }), 23.99 / 365, 'break-even')
})

test('without a deal a miner brings GoMining’s AI credits: 16.484 per TF a day, one data entry', () => {
  assert.deepEqual(plain(AI_CREDIT_RATE), { creditsPerTfDay: 16.484, read: '2026-12-31' })
  close(aiCreditsPerDay(1), 16.484, '1 TF')
  close(aiCreditsPerDay(100), 1648.4, '100 TF')
  close(aiCreditsPerDay(128), 2109.952, '128 TF')
  close(aiCreditsPerDay(10), 164.84, 'an Other size of 10 TF')
  close(aiCreditsPerDay(2.5), 41.21, 'an Other size of 2.5 TF')
  // A rate change is that one entry: the figure follows it.
  close(aiCreditsPerDay(100, 17), 1700, 'another rate')
  for (const power of [0, -1, NaN, Infinity]) { assert.equal(aiCreditsPerDay(power), null, String(power)) }

  // One decimal with each locale's separators.
  const shown = locale => [1, 100, 128].map(power => localeFormats(locale).number(aiCreditsPerDay(power), 1, 1))
  assert.deepEqual(shown('en'), ['16.5', '1,648.4', '2,110.0'])
  assert.deepEqual(shown('de'), ['16,5', '1.648,4', '2.110,0'])
  for (const locale of LOCALES) {
    assert.equal(shown(locale)[1].replace(/[^0-9]/g, ''), '16484', locale)
  }
})

test('the catalog keeps AI miners apart and leaves every Bitcoin figure as it was', () => {
  const withAi = parseSnapshot(rawCatalog)
  const without = parseSnapshot(snapshot)
  assert.deepEqual(plain(withAi.presets), plain(without.presets))
  assert.equal(withAi.aiPresets.length, 20)
  assert.ok(withAi.aiPresets.every(preset => preset.energyEfficiency === 0.43))

  const live = normalizeMarket(withAi, 'live')
  const before = normalizeMarket(without, 'live')
  const { aiMiners, ...bitcoin } = live
  const { aiMiners: none, ...bitcoinBefore } = before
  assert.deepEqual(plain(bitcoin), plain(bitcoinBefore))
  assert.deepEqual(plain(none), [])
  assert.deepEqual(plain(aiMiners[0]), { power: 1, priceUsd: 23.99, wattsPerTf: 0.43 })
  assert.deepEqual(plain(aiMiners.at(-1)), { power: 5000, priceUsd: 107449.99, wattsPerTf: 0.43 })
  assert.deepEqual(plain(aiMiners.map(miner => miner.power)), plain(aiMiners.map(miner => miner.power).sort((a, b) => a - b)))

  // A parsed reading, as the cron stores it, parses again to the same AI rows; one stored before has none.
  assert.deepEqual(plain(parseSnapshot(plain(withAi)).aiPresets), plain(withAi.aiPresets))
  const { aiPresets, ...oldReading } = withAi
  assert.deepEqual(plain(normalizeMarket(oldReading, 'snapshot').aiMiners), [])
  assert.deepEqual(plain(marketSnapshot.aiMiners), [])

  // A size listed twice keeps its cheapest price; unusable rows are dropped.
  const twice = parseSnapshot({ ...rawCatalog, presets: [...rawCatalog.presets, row(16, 360, 'ai-miner'), row(0, 5, 'ai-miner'), row(4, -1, 'ai-miner')] })
  const sixteen = normalizeMarket(twice, 'live').aiMiners.filter(miner => miner.power === 16)
  assert.deepEqual(plain(sixteen), [{ power: 16, priceUsd: 360, wattsPerTf: 0.43 }])
  assert.equal(normalizeMarket(twice, 'live').aiMiners.length, 20)
})

test('each language has its own AI miner address, sitemap entry and navigation link', () => {
  for (const [locale, path] of Object.entries(AI_MINER_PATHS)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(page.canonicalPath, path)
    assert.equal(findLocalizedPage(`${path}/`).locale, locale)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    assert.equal(SITEMAP_PAGES.find(entry => entry.path === path).changesWith, 'prices')
    const link = navigationPages(locale).find(entry => entry.basePath === AI_MINER_PATHS.en)
    assert.equal(link.path, path)
    assert.equal(link.language, locale)
    const labels = loadModule(`data/locales/${locale}`).default.navigation.labels
    assert.equal(typeof labels[AI_MINER_PATHS.en], 'string', `${locale} navigation label`)
  }
  assert.equal(new Set(Object.values(AI_MINER_PATHS)).size, 7)
})

test('every language edition has the full copy, its own metadata and working sources', () => {
  const shape = value => typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape(entry)]))
    : typeof value
  const titles = new Set()
  for (const locale of LOCALES) {
    const copy = aiMinerCopy[locale]
    assert.deepEqual(shape(copy), shape(aiMinerCopy.en), locale)
    assert.ok(copy.title.length <= 70, `${locale} title is ${copy.title.length} characters`)
    assert.ok(copy.description.length >= 120 && copy.description.length <= 180, `${locale} description is ${copy.description.length} characters`)
    titles.add(copy.title)
    assert.ok(copy.catalogRead('DATE').includes('DATE'), locale)
    assert.ok(copy.catalogHint('DATE', '0,43').includes('0,43'), locale)
    assert.ok(copy.energyHint('0,43').includes('0,43'), locale)
    assert.ok(copy.creditsHint('16.484', 'DATE').includes('16.484') && copy.creditsHint('16.484', 'DATE').includes('DATE'), locale)
    assert.ok(copy.choiceSources('DATE').includes('DATE'), locale)
    assert.equal(copy.choice.length, 6, locale)
    // The intro, the description, the note for a deal ending before payback and both payback explanations name USDC.
    for (const text of [copy.intro, copy.description, copy.termShort, copy.paybackHint, copy.formula[1]]) {
      assert.match(text, /USDC/, locale)
    }
    const credits = aiCreditSources(locale)
    assert.equal(credits.length, 2)
    assert.match(credits[0].url, /^https:\/\/gomining\.com\/([a-z]{2}\/)?blog\/gomining-ai-credits$/)
    assert.match(credits[1].url, /^https:\/\/docs\.gomining\.com\/[a-zA-Z-]+\/product\/miners\/ai-credits$/)
    const sources = aiMinerSources(locale)
    assert.equal(sources.length, 4)
    for (const source of sources) {
      assert.match(source.url, /^https:\/\/(docs\.gomining\.com|gomining\.com|storage\.googleapis\.com|api\.gomining\.com)\//)
    }
  }
  assert.equal(titles.size, 7)
  assert.equal(aiMinerSources('pl')[0].url, 'https://docs.gomining.com/en/product/miners/ai-miners')
  assert.equal(aiMinerSources('pt')[1].url, 'https://gomining.com/br/ai-miners')
  // GoMining's AI credit post and FAQ in the visitor's language; neither has a Polish edition.
  assert.deepEqual(plain(aiCreditSources('de').map(source => source.url)), ['https://gomining.com/de/blog/gomining-ai-credits', 'https://docs.gomining.com/de/product/miners/ai-credits'])
  assert.deepEqual(plain(aiCreditSources('pt').map(source => source.url)), ['https://gomining.com/br/blog/gomining-ai-credits', 'https://docs.gomining.com/pt-BR/product/miners/ai-credits'])
  assert.deepEqual(plain(aiCreditSources('pl')), plain(aiCreditSources('en')))
  assert.deepEqual(plain(aiCreditSources('en').map(source => source.url)), ['https://gomining.com/blog/gomining-ai-credits', 'https://docs.gomining.com/en/product/miners/ai-credits'])
})

async function renderAiMinerPage (locale, query, market) {
  const filename = 'ai-miner-calculator.vue'
  const source = readFileSync(new URL(`../pages/${filename}`, import.meta.url), 'utf8')
  const { descriptor } = parse(source, { filename })
  const { content } = compileScript(descriptor, { id: 'ai-miner', inlineTemplate: true, templateOptions: { ssr: true } })
  const { outputText } = typescript.transpileModule(content.replace('import.meta.server', 'true'), {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 }
  })
  const imports = {
    vue,
    'vue/server-renderer': serverRenderer,
    '~/data/cache': cache,
    '~/data/gomining': gomining,
    '~/data/locales/ai-miner': aiMinerLocales,
    '~/data/locales/routes': routes,
    '~/utils/aiMiner': aiMiner,
    '~/utils/maintenance': maintenance
  }
  const exports = {}
  const headers = {}
  runInNewContext(outputText, {
    exports,
    require: name => imports[name],
    computed: vue.computed,
    ref: vue.ref,
    useSiteLocale: () => ({ locale: vue.computed(() => locale), formats: vue.computed(() => localeFormats(locale)) }),
    usePageMeta () {},
    useRoute: () => ({ query }),
    async useFetch (url, options) {
      assert.equal(url, '/api/market')
      assert.equal(options.query.for, 'page')
      return { data: vue.shallowRef(market && Object.fromEntries(options.pick.map(key => [key, market[key]]))) }
    },
    useRequestEvent: () => ({ node: { res: { setHeader: (name, value) => { headers[name] = value } } } })
  })
  const app = vue.createSSRApp(exports.default)
  // The form controls are covered by their own components; here only their values matter.
  app.component('BaseSelect', { props: ['id', 'options', 'modelValue'], template: '<select :id="id"><option v-for="option in options" :key="option.value" :selected="option.value === modelValue">{{ option.label }}</option></select>' })
  app.component('BaseInput', { props: ['id', 'modelValue'], template: '<input :id="id" :value="modelValue">' })
  return { html: await serverRenderer.renderToString(app), headers }
}

// Collapses markup and ordinary whitespace, keeping the no-break spaces the locales format money with.
const text = html => html.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replace(/[ \t\r\n]+/g, ' ').trim()
const breakdownRows = html => [...html.match(/<table\b.*?<\/table>/s)[0].matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)]
  .map(([, cells]) => [...cells.matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)].map(([, cell]) => text(cell)))

test('the server-rendered page shows the worked example and GoMining’s read time in every language', async () => {
  const market = normalizeMarket(parseSnapshot(rawCatalog), 'live')
  const query = { size: '128', rate: '0.035', energy: '0.05', service: '0.0025', discount: '5', term: '24' }
  for (const locale of LOCALES) {
    const copy = aiMinerCopy[locale]
    const { money, number, percent, date } = localeFormats(locale)
    const { html, headers } = await renderAiMinerPage(locale, query, market)
    assert.equal(headers['Cache-Control'], 'public, max-age=0, s-maxage=600')
    const [heading, ...rows] = breakdownRows(html)
    assert.deepEqual(heading, [copy.item, copy.day, copy.month, copy.year])
    const byLabel = Object.fromEntries(rows.map(([label, ...values]) => [label, values]))
    assert.deepEqual(byLabel[copy.payout], [money(4.48), money(134.4), money(1635.2)], locale)
    assert.deepEqual(byLabel[copy.maintenance], [`−${money(0.3667456)}`, `−${money(11.002368)}`, `−${money(133.862144)}`], locale)
    assert.deepEqual(byLabel[copy.electricity], [money(0.066048), money(1.98144), money(24.10752)], locale)
    assert.deepEqual(byLabel[copy.net], [money(4.1132544), money(123.397632), money(1501.337856)], locale)
    const page = text(html)
    assert.ok(page.includes(`${money(4.1132544)} ${copy.netPerDay}`), locale)
    assert.ok(page.includes(percent(4.1132544 * 365 / 2893.99)), `${locale} ROI`)
    assert.ok(page.includes(copy.paybackDays(number(704, 0))), `${locale} payback`)
    assert.ok(page.includes(copy.termNet(number(24))), `${locale} term`)
    assert.ok(page.includes(copy.termCovers), `${locale} term covers`)
    // GoMining's figures carry the catalog's read time; the deal figures are marked as the visitor's.
    const readAt = `${date(market.fetchedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} UTC`
    assert.ok(page.includes(copy.catalogRead(readAt)), `${locale} read time`)
    assert.ok(page.includes(copy.yours), `${locale} visitor label`)
    assert.ok(html.includes(`>${number(128)} TF · ${money(2893.99)}</option>`.replace('>', ' selected>')), `${locale} selected size`)
  }
})

test('the page explains what to enter before a deal, and falls back without GoMining’s AI prices', async () => {
  const market = normalizeMarket(parseSnapshot(rawCatalog), 'live')
  const blank = await renderAiMinerPage('en', {}, market)
  assert.ok(text(blank.html).includes(aiMinerCopy.en.empty))
  assert.ok(blank.html.includes(' selected>16 TF · $371.99</option>'))
  assert.ok(text(blank.html).includes('1 TF $23.99 $23.99 $0.065726'))

  // A stored reading from before AI miners were recorded: no prices, a short CDN lifetime, and own figures.
  const { aiMiners, ...oldReading } = { ...marketSnapshot, source: 'snapshot' }
  const fallback = await renderAiMinerPage('de', { size: '10', price: '250', rate: '0.05' }, oldReading)
  assert.equal(fallback.headers['Cache-Control'], cache.SHORT_CDN_CACHE_CONTROL)
  assert.ok(text(fallback.html).includes(aiMinerCopy.de.catalogMissing))
  assert.ok(fallback.html.includes(' selected>Andere Größe</option>'))
  const { money } = localeFormats('de')
  assert.ok(text(fallback.html).includes(`${money(0.5)} ${aiMinerCopy.de.netPerDay}`), 'own size without an energy factor')
})

test('every language shows a size’s AI credits before any deal, unmoved by the discount', async () => {
  const market = normalizeMarket(parseSnapshot(rawCatalog), 'live')
  for (const locale of LOCALES) {
    const copy = aiMinerCopy[locale]
    const { number, date } = localeFormats(locale)
    const read = date('2026-12-31T12:00:00Z')
    const hint = copy.creditsHint(number(16.484, 3), read)
    for (const [query, credits] of [[{ size: '1' }, 16.484], [{ size: '100' }, 1648.4], [{ size: '128' }, 2109.952], [{ size: '128', discount: '40' }, 2109.952], [{}, 16 * 16.484]]) {
      const page = text((await renderAiMinerPage(locale, query, market)).html)
      assert.ok(page.includes(`${number(credits, 1, 1)} ${copy.creditsPerDay}`), `${locale} ${JSON.stringify(query)}`)
      assert.ok(page.includes(text(hint)), `${locale} rate label`)
      assert.ok(page.includes(copy.empty), `${locale} no deal yet`)
    }
    // An Other size needs only its TF.
    const other = text((await renderAiMinerPage(locale, { size: '10' }, market)).html)
    assert.ok(other.includes(`${number(164.84, 1, 1)} ${copy.creditsPerDay}`), `${locale} other size`)
    const zero = text((await renderAiMinerPage(locale, { size: '0' }, market)).html)
    assert.ok(zero.includes(copy.creditsMissing), `${locale} no size`)

    // The section gives GoMining's rules and cites its post and FAQ with the read date.
    const { html } = await renderAiMinerPage(locale, {}, market)
    const page = text(html)
    assert.ok(page.includes(copy.choiceTitle), locale)
    for (const rule of copy.choice) { assert.ok(page.includes(text(rule)), `${locale} rule`) }
    assert.ok(page.includes(text(copy.choiceSources(read))), `${locale} read date`)
    for (const source of aiCreditSources(locale)) { assert.ok(html.includes(`href="${source.url}"`), `${locale} ${source.url}`) }
  }
  const en = text((await renderAiMinerPage('en', { size: '128' }, market)).html)
  assert.ok(en.includes(`2,110.0 ${aiMinerCopy.en.creditsPerDay}`))
})

test('a deal that ends before payback says the miner then brings AI credits, and no discount reads $0.00', async () => {
  const market = normalizeMarket(parseSnapshot(rawCatalog), 'live')
  const query = { size: '128', rate: '0.035', energy: '0.05', service: '0.0025', term: '12' }
  for (const locale of LOCALES) {
    const copy = aiMinerCopy[locale]
    const { money } = localeFormats(locale)
    const { html } = await renderAiMinerPage(locale, query, market)
    const page = text(html)
    assert.ok(page.includes(text(copy.termShort)), `${locale} term short`)
    assert.ok(page.includes(text(copy.paybackHint)), `${locale} payback hint`)
    assert.ok(page.includes(text(copy.formula[1])), `${locale} payback explanation`)
    const [, ...rows] = breakdownRows(html)
    const byLabel = Object.fromEntries(rows.map(([label, ...values]) => [label, values]))
    assert.deepEqual(byLabel[copy.discountRow], [money(0), money(0), money(0)], `${locale} no discount`)
    assert.ok(!page.includes(`−${money(0)}`), `${locale} no −0`)
    // A deal without maintenance fees leaves no negative zero either.
    const free = text((await renderAiMinerPage(locale, { size: '128', rate: '0.035' }, market)).html)
    assert.ok(!free.includes(`−${money(0)}`), `${locale} free deal`)
  }
})
