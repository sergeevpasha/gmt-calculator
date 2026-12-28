import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { amountForShare, daysToAmount, feeDays, feeShare, readWallet, satToUsd, WITHDRAWAL_DEFAULTS, withdrawalPlan } = loadModule('utils/withdrawal')
const { LOCALES, WITHDRAWAL_PATHS, findLocalizedPage } = loadModule('data/locales/routes')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const { withdrawalCopy, withdrawalSources } = loadModule('data/locales/withdrawal')
const { paybackGuide } = loadModule('data/locales/payback-guide')

// The December 27 and 28 payouts as /api/market/history served them on December 28: $0.05 per kWh and a $0.0089
// service fee per TH.
const RECORDS = [
  ['2026-12-27', 0.022980546205080936, 46.71, 49201.21568663],
  ['2026-12-28', 0.02416783710390476, 49.08, 49237.55765366]
].map(([date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd]) => ({ date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }))
const market = { ...marketSnapshot, ...RECORDS.at(-1), incomeDate: '2026-12-28T01:57:44.902Z' }
// GoMining's July 6, 2026 minimum and fee, with an empty wallet.
const JULY_6 = { balanceSat: 0, minimumSat: 1200, feeSat: 200 }
const close = (actual, expected, digits) => assert.equal(Number(actual.toFixed(digits)), expected, `${actual} ≈ ${expected}`)
// Arrays made inside the loaded modules' context compare by value only once copied into this one.
const plain = value => JSON.parse(JSON.stringify(value))
const step = (plan, percent) => plan.steps.find(entry => entry.percent === percent)

test('the defaults are GoMining’s July 6, 2026 figures and an empty wallet', () => {
  assert.deepEqual({ ...WITHDRAWAL_DEFAULTS }, { balanceSat: 0, minimumSat: 1200, feeSat: 200, date: '2026-07-06' })
})

test('10 TH at 12 W/TH with 20% off, the page’s default miner, at the December 28 record', () => {
  const plan = withdrawalPlan(RECORDS, { power: 10, efficiency: 12, discount: 20 }, market, JULY_6)
  assert.equal(plan.day.date, '2026-12-28')
  close(plan.perDayUsd, 0.05526, 5)
  close(plan.perDaySat, 112.23, 2)
  assert.equal(plan.minimumDays, 11)
  close(plan.feeDays, 1.78, 2)
  close(plan.minimumShare, 0.1667, 4)
  assert.equal(plan.minimumArrivesSat, 1000)
  assert.equal(plan.balanceShare, null)
  assert.deepEqual(plain(plan.steps.map(entry => [entry.percent, entry.amountSat, entry.days, entry.belowMinimum])), [
    [10, 2000, 18, false],
    [5, 4000, 36, false],
    [2, 10000, 90, false],
    [1, 20000, 179, false]
  ])
  close(step(plan, 1).amountUsd, 9.85, 2)
})

test('100 TH at 12 W/TH with 20% off at the December 28 record', () => {
  const plan = withdrawalPlan(RECORDS, { power: 100, efficiency: 12, discount: 20 }, market, JULY_6)
  close(plan.perDayUsd, 0.55258, 5)
  close(plan.perDaySat, 1122.27, 2)
  assert.equal(plan.minimumDays, 2)
  close(plan.feeDays, 0.18, 2)
  assert.equal(step(plan, 1).days, 18)
})

test('1 TH at 12 W/TH with no discount at the December 28 record', () => {
  const plan = withdrawalPlan(RECORDS, { power: 1, efficiency: 12, discount: 0 }, market, JULY_6)
  close(plan.perDaySat, 1.76, 2)
  assert.equal(plan.minimumDays, 683)
  close(plan.feeDays, 113.74, 2)
})

test('a protected miner never reaches the minimum at this payout: 100 TH at 20 W/TH with no discount', () => {
  const plan = withdrawalPlan(RECORDS, { power: 100, efficiency: 20, discount: 0 }, market, JULY_6)
  assert.equal(plan.day.protected, true)
  assert.equal(plan.perDaySat, 0)
  assert.equal(plan.perDayUsd, 0)
  assert.equal(plan.minimumDays, null)
  assert.equal(plan.feeDays, null)
  assert.ok(plan.steps.every(entry => entry.days === null))
  // A wallet that already holds the minimum can still withdraw it today.
  const funded = withdrawalPlan(RECORDS, { power: 100, efficiency: 20, discount: 0 }, market, { ...JULY_6, balanceSat: 1500 })
  assert.equal(funded.minimumDays, 0)
  close(funded.balanceShare, 0.1333, 4)
  assert.equal(step(funded, 10).days, null)
})

test('the days to an amount count from the balance, and are 0 once the balance reaches it', () => {
  assert.equal(daysToAmount(1200, 0, 112.23), 11)
  assert.equal(daysToAmount(1200, 1000, 112.23), 2)
  assert.equal(daysToAmount(1200, 1200, 112.23), 0)
  assert.equal(daysToAmount(1200, 5000, 112.23), 0)
  // A balance above the amount needs no mining day, even for a miner that receives nothing.
  assert.equal(daysToAmount(1200, 5000, 0), 0)
  // Exactly one day's worth needs one day, not two.
  assert.equal(daysToAmount(200, 0, 100), 2)
  assert.equal(daysToAmount(200, 100, 100), 1)
  // A protected miner receives nothing and never gets there.
  assert.equal(daysToAmount(1200, 0, 0), null)
  assert.equal(daysToAmount(1200, 0, -5), null)
  assert.equal(daysToAmount(1200, 0, Number.NaN), null)
})

test('the fee’s share, its cost in days of mining and the withdrawal at each share', () => {
  close(feeShare(200, 1200), 0.1667, 4)
  assert.equal(feeShare(200, 2000), 0.1)
  assert.equal(feeShare(200, 20000), 0.01)
  assert.equal(feeShare(0, 1200), 0)
  assert.equal(feeShare(200, 0), Infinity)
  close(feeDays(200, 112.23), 1.78, 2)
  assert.equal(feeDays(200, 0), null)
  assert.equal(amountForShare(200, 0.1), 2000)
  assert.equal(amountForShare(200, 0.01), 20000)
  assert.equal(Math.round(amountForShare(200, 0.05)), 4000)
})

test('sat convert to USD at the record’s BTC rate', () => {
  close(satToUsd(20000, 49237.55765366), 9.85, 2)
  close(satToUsd(200, 49237.55765366), 0.098, 3)
  assert.equal(satToUsd(100000000, 49237.55765366), 49237.55765366)
  assert.equal(satToUsd(0, 49237.55765366), 0)
})

test('a share the minimum already beats is marked instead of given days', () => {
  const plan = withdrawalPlan(RECORDS, { power: 10, efficiency: 12, discount: 20 }, market, { balanceSat: 0, minimumSat: 5000, feeSat: 200 })
  assert.deepEqual(plain(plan.steps.map(entry => [entry.percent, entry.belowMinimum])), [[10, true], [5, true], [2, false], [1, false]])
  assert.equal(step(plan, 10).days, null)
  assert.equal(plan.minimumDays, 45)
  // A free withdrawal has no share to reach.
  const free = withdrawalPlan(RECORDS, { power: 10, efficiency: 12, discount: 20 }, market, { balanceSat: 0, minimumSat: 1200, feeSat: 0 })
  assert.equal(free.minimumShare, 0)
  assert.ok(free.steps.every(entry => entry.belowMinimum))
  assert.equal(withdrawalPlan([], { power: 10, efficiency: 12, discount: 20 }, market, JULY_6), undefined)
})

test('the wallet takes whole sat with a fee below the minimum', () => {
  assert.deepEqual({ ...readWallet(0, 1200, 200) }, JULY_6)
  assert.deepEqual({ ...readWallet(1500, 1, 0) }, { balanceSat: 1500, minimumSat: 1, feeSat: 0 })
  assert.equal(readWallet('', 1200, 200), null)
  assert.equal(readWallet(0, 0, 0), null)
  assert.equal(readWallet(0, 1200, 1200), null)
  assert.equal(readWallet(0, 1200, 1500), null)
  assert.equal(readWallet(-1, 1200, 200), null)
  assert.equal(readWallet(0.5, 1200, 200), null)
})

test('the page has GoMining’s word for withdrawal in each language’s address, title and H1', () => {
  const words = { en: 'withdrawal', de: 'Auszahlung', es: 'retiro', pt: 'saque', fr: 'retrait', it: 'prelievo', pl: 'wypłat' }
  const paths = { en: '/withdrawal-calculator', de: '/de/auszahlungsrechner', es: '/es/calculadora-retiro', pt: '/pt/calculadora-de-saque', fr: '/fr/calculateur-retrait', it: '/it/calcolatore-prelievo', pl: '/pl/kalkulator-wyplaty' }
  assert.deepEqual({ ...WITHDRAWAL_PATHS }, paths)
  const keys = Object.keys(withdrawalCopy.en).sort()
  const descriptions = new Set()
  for (const [locale, path] of Object.entries(paths)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    const copy = withdrawalCopy[locale]
    assert.deepEqual(Object.keys(copy).sort(), keys, `${locale} keys`)
    assert.equal(copy.needs.length, withdrawalCopy.en.needs.length)
    assert.deepEqual(plain(copy.history.map(entry => [entry.date, entry.post, entry.quote])), plain(withdrawalCopy.en.history.map(entry => [entry.date, entry.post, entry.quote])))
    const word = words[locale].toLowerCase()
    assert.ok(copy.title.toLowerCase().includes(word), `${locale} title`)
    assert.ok(`${copy.headingPrefix} ${copy.heading}`.toLowerCase().includes(word), `${locale} H1`)
    assert.ok(copy.description.length <= 170, `${locale} description is ${copy.description.length} characters`)
    descriptions.add(copy.description)
    assert.notEqual(copy.never, '')
    // The header keeps its ten links; the footer links the page in the visitor's language.
    assert.equal(navigationPages(locale).length, 10)
    assert.ok(!navigationPages(locale).some(entry => entry.basePath === paths.en))
    const footer = navigationPages(locale, { footer: true }).find(entry => entry.basePath === paths.en)
    assert.equal(footer.path, path)
    if (locale !== 'en') {
      assert.ok(loadModule(`data/locales/${locale}`).default.navigation.labels[paths.en], `${locale} footer label`)
      assert.ok(copy.englishPost, `${locale} says the Telegram quotes are in English`)
    }
    const sources = withdrawalSources(locale)
    assert.equal(sources.app.url, `https://app.gomining.com/assets/i18n/${locale}.json`)
    assert.equal(sources.app.hreflang, LOCALES[locale].tag)
    // The payback guide's "Can you withdraw GoMining rewards?" links the page in the same language.
    const answer = paybackGuide[locale].faq.find(item => item.id === 'withdraw-btc')
    const links = answer.answer.flatMap(block => block.paragraph).filter(part => typeof part !== 'string')
    const link = links.find(part => part.href === `https://gmt.guru${path}`)
    assert.ok(link, `${locale} guide links ${path}`)
    assert.equal(link.hreflang, LOCALES[locale].tag)
  }
  assert.equal(descriptions.size, 7)
  assert.equal(SITEMAP_PAGES.length, 92)
  // Polish says which quotes are translated from English.
  assert.match(withdrawalCopy.pl.sourcesLanguage, /przetłumaczone/)
})

test('day counts read in each language’s plural', () => {
  assert.equal(withdrawalCopy.en.days(1, '1'), '1 day')
  assert.equal(withdrawalCopy.en.days(11, '11'), '11 days')
  assert.equal(withdrawalCopy.de.days(1.78, '1,78'), '1,78 Tage')
  assert.equal(withdrawalCopy.fr.days(1.78, '1,78'), '1,78 jour')
  assert.equal(withdrawalCopy.fr.days(11, '11'), '11 jours')
  assert.equal(withdrawalCopy.pl.days(1, '1'), '1 dzień')
  assert.equal(withdrawalCopy.pl.days(2, '2'), '2 dni')
  assert.equal(withdrawalCopy.pl.days(11, '11'), '11 dni')
  assert.equal(withdrawalCopy.pl.days(1.78, '1,78'), '1,78 dnia')
})
