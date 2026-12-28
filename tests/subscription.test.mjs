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
const { marketSnapshot } = gomining
const subscription = loadModule('utils/subscription')
const { bonusPercent, estimateSubscription, MAX_MONTHS, SUBSCRIPTION_BONUS_PERCENTS } = subscription
const subscriptionLocales = loadModule('data/locales/subscription')
const { subscriptionCopy, subscriptionSources } = subscriptionLocales
const routes = loadModule('data/locales/routes')
const { SUBSCRIPTION_PATHS, findLocalizedPage } = routes
const { localeFormats } = loadModule('data/locales/format')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const cache = loadModule('data/cache')
const maintenance = loadModule('utils/maintenance')
const minerFees = loadModule('utils/minerFees')

const LOCALES = ['en', 'de', 'es', 'pt', 'fr', 'it', 'pl']
const plain = value => JSON.parse(JSON.stringify(value))
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} != ${expected}`)

// The worked example in the pull request, at the bundled GoMining reading: a 100 TH miner at 15 W/TH on a
// $99.99 plan whose 1st payment adds 5 TH, for 12 months, with no maintenance discount.
const rates = { rewardUsdPerThDay: marketSnapshot.rewardUsdPerThDay, kwhPriceUsd: marketSnapshot.kwhPriceUsd, serviceUsdPerThDay: marketSnapshot.serviceUsdPerThDay }
const example = { power: 100, efficiency: 15, priceUsd: 99.99, firstPaymentTh: 5, months: 12, discountPercent: 0 }
const exampleNet = rates.rewardUsdPerThDay - (rates.kwhPriceUsd * 24 * 15 / 1000) - rates.serviceUsdPerThDay

// An independent day-by-day reading of GoMining's rules: payment k on day 30 × (k − 1), its TH earning from then.
function simulate ({ firstPaymentTh, months, priceUsd }, net) {
  const added = Array.from({ length: months }, (_, index) => firstPaymentTh * (1 + [0, 2, 4, 6, 8][Math.min(index, 4)] / 100))
  let earned = 0
  let netByEnd = null
  let payback = null
  for (let day = 0; day < 100000 && (payback === null || netByEnd === null); day++) {
    earned += added.reduce((total, th, index) => total + (day >= index * 30 ? th * net : 0), 0)
    if (day === months * 30 - 1) { netByEnd = earned }
    if (payback === null && earned >= priceUsd * months - 1e-9) { payback = day + 1 }
  }
  return { added, netByEnd, payback }
}

test('the bonus follows GoMining’s docs: none, then 2, 4, 6 and 8% from the 5th payment onward', () => {
  assert.deepEqual(plain(SUBSCRIPTION_BONUS_PERCENTS), [0, 2, 4, 6, 8])
  assert.deepEqual([1, 2, 3, 4, 5, 6, 12, 60].map(bonusPercent), [0, 2, 4, 6, 8, 8, 8, 8])
})

test('the worked example adds bonus TH month by month and compares a one-time upgrade', () => {
  const estimate = estimateSubscription(example, rates)
  close(estimate.netPerThDay, exampleNet, 'net per TH per day')
  close(exampleNet, 0.012051242332164196, 'example net')
  assert.deepEqual(plain(estimate.timeline.map(row => row.bonusPercent)), [0, 2, 4, 6, 8, 8, 8, 8, 8, 8, 8, 8])
  assert.deepEqual(plain(estimate.timeline.slice(0, 5).map(row => Number(row.addedTh.toFixed(9)))), [5, 5.1, 5.2, 5.3, 5.4])
  close(estimate.subscription.th, 63.8, 'subscribed TH')
  close(estimate.timeline.at(-1).minerTh, 163.8, 'miner TH')
  close(estimate.totalPaidUsd, 1199.88, 'total paid')
  close(estimate.planPricePerTh, 19.998, 'price per TH')
  close(estimate.oneTime.th, 60, 'one-time TH')
  // 410.2 TH-months of earning for the subscription against 720 for the one-time upgrade.
  close(estimate.subscription.netUsd, 12306 * exampleNet, 'subscription net')
  close(estimate.oneTime.netUsd, 21600 * exampleNet, 'one-time net')
  close(estimate.timeline[0].minerNetUsd, 105 * 30 * exampleNet, 'month 1 miner net')
  close(estimate.timeline[0].subscribedNetUsd, 150 * exampleNet, 'month 1 subscribed net')
  close(estimate.timeline.at(-1).subscribedNetUsd, estimate.subscription.netUsd, 'last month')

  const reference = simulate(example, exampleNet)
  assert.deepEqual(plain(estimate.timeline.map(row => Number(row.addedTh.toFixed(9)))), reference.added.map(th => Number(th.toFixed(9))))
  close(estimate.subscription.netUsd, reference.netByEnd, 'simulated net')
  assert.equal(estimate.subscription.paybackDays, reference.payback)
  assert.equal(estimate.subscription.paybackDays, 1728)
  assert.equal(estimate.oneTime.paybackDays, Math.ceil(1199.88 / (60 * exampleNet)))
  assert.equal(estimate.oneTime.paybackDays, 1660)
  assert.deepEqual(plain(estimate.eligible), { power: true, efficiency: true })
})

test('the projection matches a day-by-day simulation for other plans, discounts and periods', () => {
  for (const months of [1, 2, 5, 7, 24, MAX_MONTHS]) {
    for (const discountPercent of [0, 7.5, 100]) {
      for (const [priceUsd, firstPaymentTh] of [[39.99, 2], [499.99, 30.5]]) {
        const inputs = { ...example, months, discountPercent, priceUsd, firstPaymentTh, power: 0 }
        const estimate = estimateSubscription(inputs, rates)
        const electricity = minerFees.minerFeeUsd(minerFees.electricityUsdPerThDay(rates.kwhPriceUsd, 15), 1, discountPercent)
        const service = minerFees.minerFeeUsd(rates.serviceUsdPerThDay, 1, discountPercent)
        const net = rates.rewardUsdPerThDay - electricity - service
        const reference = simulate(inputs, net)
        close(estimate.subscription.netUsd, reference.netByEnd, `net ${months} ${discountPercent}`)
        assert.equal(estimate.subscription.paybackDays, reference.payback, `payback ${months} ${discountPercent} ${priceUsd}`)
        assert.ok(estimate.oneTime.netUsd > estimate.subscription.netUsd || months === 1, 'TH bought at once earn longer')
        if (months >= 5) { assert.ok(estimate.subscription.th > estimate.oneTime.th, 'the bonus adds TH') }
        if (months === 1) { close(estimate.subscription.th, estimate.oneTime.th, 'one payment has no bonus') }
      }
    }
  }
})

test('a separate one-time upgrade price, a losing miner, ineligible miners and bad input', () => {
  const quoted = estimateSubscription({ ...example, upgradePricePerTh: 18 }, rates)
  close(quoted.oneTime.th, 1199.88 / 18, 'quoted one-time TH')
  close(quoted.subscription.th, 63.8, 'the plan is unchanged')

  const losing = estimateSubscription({ ...example, efficiency: 30 }, { ...rates, rewardUsdPerThDay: 0.01 })
  assert.equal(losing.netPerThDay, 0)
  assert.equal(losing.subscription.netUsd, 0)
  assert.equal(losing.subscription.paybackDays, null)
  assert.equal(losing.oneTime.paybackDays, null)

  assert.deepEqual(plain(estimateSubscription({ ...example, power: 1000, efficiency: 12 }, rates).eligible), { power: false, efficiency: false })
  assert.deepEqual(plain(estimateSubscription({ ...example, power: 999.99, efficiency: 12.5 }, rates).eligible), { power: true, efficiency: true })

  for (const change of [{ power: -1 }, { efficiency: 0 }, { priceUsd: 0 }, { firstPaymentTh: NaN }, { months: 0 }, { months: 2.5 }, { months: MAX_MONTHS + 1 }, { discountPercent: 101 }, { upgradePricePerTh: 0 }]) {
    assert.equal(estimateSubscription({ ...example, ...change }, rates), null, JSON.stringify(change))
  }
  assert.equal(estimateSubscription(example, { ...rates, kwhPriceUsd: -1 }), null)
})

test('each language has its own subscription address, sitemap entry and navigation link', () => {
  for (const [locale, path] of Object.entries(SUBSCRIPTION_PATHS)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(page.canonicalPath, path)
    assert.equal(findLocalizedPage(`${path}/`).locale, locale)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    assert.equal(SITEMAP_PAGES.find(entry => entry.path === path).changesWith, 'payout')
    const link = navigationPages(locale).find(entry => entry.basePath === SUBSCRIPTION_PATHS.en)
    assert.equal(link.path, path)
    assert.equal(link.language, locale)
    const labels = loadModule(`data/locales/${locale}`).default.navigation.labels
    assert.equal(typeof labels[SUBSCRIPTION_PATHS.en], 'string', `${locale} navigation label`)
  }
  assert.equal(new Set(Object.values(SUBSCRIPTION_PATHS)).size, 7)
  assert.equal(navigationPages('en').length, 10)
})

test('every language edition has the full copy, its own metadata and working sources', () => {
  const shape = value => Array.isArray(value)
    ? value.map(shape)
    : typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape(entry)]))
      : typeof value
  const titles = new Set()
  const descriptions = new Set()
  for (const locale of LOCALES) {
    const copy = subscriptionCopy[locale]
    assert.deepEqual(shape(copy), shape(subscriptionCopy.en), locale)
    assert.ok(copy.title.length <= 70, `${locale} title is ${copy.title.length} characters`)
    assert.ok(copy.description.length >= 120 && copy.description.length <= 180, `${locale} description is ${copy.description.length} characters`)
    titles.add(copy.title)
    descriptions.add(copy.description)
    for (const [key, args] of Object.entries({ monthsHint: ['60'], upgradeHint: ['$1'], ineligiblePower: ['1000'], ineligibleEfficiency: ['12'], thAdded: ['12'], withBonus: ['3'], netEarned: ['12'], paybackDays: ['9'], compare: ['12'], compareHint: ['$2', '$3'], moreTh: ['X', '4'], moreNet: ['Y', '$5'], figuresRead: ['DATE'], electricity: ['15'], bonusRead: ['DATE'], payment: ['1'], paymentOnward: ['5'], sourcesTitle: ['DATE'] })) {
      const result = copy[key](...args)
      for (const arg of args) { assert.ok(result.includes(arg), `${locale}.${key} keeps ${arg}`) }
    }
    assert.equal(copy.eligibility.length, 5)
    const sources = subscriptionSources(locale)
    assert.equal(sources.length, 4)
    for (const source of sources) {
      assert.match(source.url, /^https:\/\/(docs\.gomining\.com|gomining\.com|api\.gomining\.com)\//)
    }
  }
  assert.equal(titles.size, 7)
  assert.equal(descriptions.size, 7)
  assert.equal(subscriptionSources('pl')[0].url, 'https://docs.gomining.com/en/product/miners/miner-subscriptions')
  assert.equal(subscriptionSources('pt')[0].url, 'https://docs.gomining.com/pt-BR/product/miners/miner-subscriptions')
})

async function renderSubscriptionPage (locale, query, market) {
  const filename = 'miner-subscription-calculator.vue'
  const source = readFileSync(new URL(`../pages/${filename}`, import.meta.url), 'utf8')
  const { descriptor } = parse(source, { filename })
  const { content } = compileScript(descriptor, { id: 'subscription', inlineTemplate: true, templateOptions: { ssr: true } })
  const { outputText } = typescript.transpileModule(content.replace('import.meta.server', 'true'), {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 }
  })
  const imports = {
    vue,
    'vue/server-renderer': serverRenderer,
    '~/data/cache': cache,
    '~/data/gomining': gomining,
    '~/data/locales/subscription': subscriptionLocales,
    '~/data/locales/routes': routes,
    '~/utils/maintenance': maintenance,
    '~/utils/minerFees': minerFees,
    '~/utils/subscription': subscription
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
  app.component('BaseInput', { props: ['id', 'modelValue'], template: '<input :id="id" :value="modelValue">' })
  return { html: await serverRenderer.renderToString(app), headers }
}

const text = html => html.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replace(/[ \t\r\n]+/g, ' ').trim()
const tableRows = (html, index) => [...[...html.matchAll(/<table\b.*?<\/table>/gs)][index][0].matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)]
  .map(([, cells]) => [...cells.matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)].map(([, cell]) => text(cell)))

test('the server-rendered page shows the worked example and GoMining’s read time in every language', async () => {
  const market = { ...marketSnapshot, source: 'live' }
  const query = { power: '100', efficiency: '15', price: '99.99', th: '5', months: '12' }
  for (const locale of LOCALES) {
    const copy = subscriptionCopy[locale]
    const { money, number, date } = localeFormats(locale)
    const { html, headers } = await renderSubscriptionPage(locale, query, market)
    assert.equal(headers['Cache-Control'], 'public, max-age=0, s-maxage=600')
    const page = text(html)
    assert.ok(page.includes(`${number(63.8, 2)} TH ${copy.withBonus(number(3.8, 2))}`), `${locale} TH added`)
    assert.ok(page.includes(money(1199.88)), `${locale} total paid`)
    assert.ok(page.includes(copy.paybackDays(number(1728, 0))), `${locale} payback`)

    const [compareHead, ...compare] = tableRows(html, 0)
    assert.deepEqual(compareHead, [copy.option, copy.subscriptionColumn, copy.oneTimeColumn])
    assert.deepEqual(compare[0], [copy.thRow, `${number(63.8, 2)} TH`, `${number(60, 2)} TH`], locale)
    assert.deepEqual(compare[1], [copy.netRow, money(12306 * exampleNet), money(21600 * exampleNet)], locale)
    assert.deepEqual(compare[2], [copy.paybackRow, copy.paybackDays(number(1728, 0)), copy.paybackDays(number(1660, 0))], locale)
    assert.ok(page.includes(copy.moreTh(copy.subscriptionColumn, number(3.8, 2))), `${locale} TH verdict`)
    assert.ok(page.includes(copy.moreNet(copy.oneTimeColumn, money(9294 * exampleNet))), `${locale} net verdict`)

    const [, ...months] = tableRows(html, 1)
    assert.equal(months.length, 12)
    assert.deepEqual(months[0].slice(0, 5), [number(1, 0), '–', number(5, 2), number(105, 2), money(99.99)], locale)
    assert.deepEqual(months[4].slice(2, 4), [number(5.4, 2), number(126, 2)], locale)
    assert.equal(months[11][6], money(12306 * exampleNet), locale)

    // GoMining's figures carry their read time; the plan and miner are marked as the visitor's.
    const readAt = `${date(market.fetchedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} UTC`
    assert.ok(page.includes(copy.figuresRead(readAt)), `${locale} read time`)
    assert.ok(page.includes(copy.yours), `${locale} visitor label`)
    assert.ok(page.includes(copy.goMining), `${locale} GoMining label`)
    assert.ok(page.includes(copy.eligibility[1]), `${locale} rules`)
    assert.ok(html.includes(`href="${subscriptionSources(locale)[0].url}"`), `${locale} docs link`)
    assert.equal(tableRows(html, 2).length, 6, `${locale} bonus ladder`)
  }
})

test('before a plan the page shows today’s figures, warns about ineligible miners and rejects bad input', async () => {
  const blank = await renderSubscriptionPage('en', {}, { ...marketSnapshot, source: 'snapshot' })
  assert.equal(blank.headers['Cache-Control'], cache.SHORT_CDN_CACHE_CONTROL)
  const page = text(blank.html)
  assert.ok(page.includes(subscriptionCopy.en.empty))
  assert.ok(page.includes(`${subscriptionCopy.en.netPerTh} ${localeFormats('en').money(exampleNet, 4, 6)}`), 'net per TH at the default 15 W/TH')
  assert.ok(blank.html.includes('id="subscription-power" value="100"'))

  const ineligible = text((await renderSubscriptionPage('de', { power: '1200', efficiency: '12', price: '50', th: '2' }, marketSnapshot)).html)
  assert.ok(ineligible.includes(subscriptionCopy.de.ineligiblePower(localeFormats('de').number(1000, 0))))
  assert.ok(ineligible.includes(subscriptionCopy.de.ineligibleEfficiency(localeFormats('de').number(12, 0))))

  const bad = text((await renderSubscriptionPage('en', { price: '50', th: '2', months: '61' }, marketSnapshot)).html)
  assert.ok(bad.includes(subscriptionCopy.en.errors.plan('60')))
})
