import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { useInvest } = loadModule('composables/useInvest')
const {
  auctionPlan, convertPrice, MARKETPLACE_DEFAULTS, MARKETPLACE_FEE, marketplacePlan, MAX_AUCTION_DROPS, priceDifference,
  priceInUsd, readAuction, readPrice, rewardDays, sellerReceives
} = loadModule('utils/marketplace')
const { marketplaceCacheControl, median, parseSales, saleDifference, salesByEfficiency, salesFeed, salesSummary } = loadModule('utils/marketplaceSales')
const { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } = loadModule('data/cache')
const { LOCALES, MARKETPLACE_PATHS, findLocalizedPage } = loadModule('data/locales/routes')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const { marketplaceCopy, marketplaceSources } = loadModule('data/locales/marketplace')
const { paybackGuide } = loadModule('data/locales/payback-guide')

// The December 28 payout as /api/market/history served it on December 28: $0.05 per kWh and a $0.0089 service fee
// per TH. GoMining's catalog has only its 12 W/TH price list since the primary market moved to 15 W/TH, so the
// market keeps that ladder alone, as the live /api/market did at 21:25 UTC on December 28.
const RECORD = { date: '2026-12-28', rewardUsdPerThDay: 0.02416783710390476, rewardSatPerThDay: 49.08, btcPriceUsd: 49237.55765366, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }
const market = { ...marketSnapshot, ...RECORD, incomeDate: '2026-12-28T01:57:44.902Z', ladders: marketSnapshot.ladders.filter(ladder => ladder.efficiency === 12) }
const { minerPrice } = useInvest(() => market)
const close = (actual, expected, digits) => assert.equal(Number(actual.toFixed(digits)), expected, `${actual} ≈ ${expected}`)
// Arrays made inside the loaded modules' context compare by value only once copied into this one.
const plain = value => JSON.parse(JSON.stringify(value))
const plan = (power, efficiency, discount, value, unit = 'usd') =>
  marketplacePlan([RECORD], { power, efficiency, discount }, market, { value, unit }, minerPrice(power, efficiency))

test('GoMining’s price for the worked examples’ miners is the homepage’s Miner price', () => {
  assert.equal(minerPrice(10, 12), 186.99)
  assert.equal(minerPrice(100, 12), 1822.49)
  // 20 W/TH steps down from the 12 W/TH list by GoMining's value per W/TH: 1,822.49 − (3 × 2.098 + 5 × 0.772) × 100.
  assert.equal(minerPrice(100, 20), 807.09)
})

test('10 TH at 12 W/TH with 20% off, the default miner, and a $150 listing', () => {
  const result = plan(10, 12, 20, 150)
  assert.equal(result.day.date, '2026-12-28')
  close(result.perDayUsd, 0.05526, 5)
  close(result.perDaySat, 112.23, 2)
  assert.equal(result.goMiningUsd, 186.99)
  close(result.goMiningPerThUsd, 18.70, 2)
  assert.equal(result.buy.goMiningPaybackDays, 3384)
  // The buyer pays the listed price.
  assert.equal(result.buy.perThUsd, 15)
  close(result.buy.difference, -0.198, 3)
  assert.equal(result.buy.paybackDays, 2715)
  // The seller pays the 5%.
  assert.equal(result.sale.receivedUsd, 142.5)
  close(result.sale.feeUsd, 7.5, 2)
  close(result.sale.rewardDays, 2578.82, 2)
  close(result.sale.fullPriceDays, 2714.54, 2)
})

test('100 TH at 12 W/TH with 20% off and a $1,500 listing', () => {
  const result = plan(100, 12, 20, 1500)
  close(result.perDayUsd, 0.55258, 5)
  assert.equal(result.goMiningUsd, 1822.49)
  close(result.goMiningPerThUsd, 18.22, 2)
  assert.equal(result.buy.goMiningPaybackDays, 3299)
  assert.equal(result.buy.perThUsd, 15)
  close(result.buy.difference, -0.177, 3)
  assert.equal(result.buy.paybackDays, 2715)
  assert.equal(result.sale.receivedUsd, 1425)
  close(result.sale.rewardDays, 2578.82, 2)
})

test('a protected miner receives nothing: 100 TH at 20 W/TH with no discount and a $600 listing', () => {
  const result = plan(100, 20, 0, 600)
  assert.equal(result.day.protected, true)
  assert.equal(result.perDayUsd, 0)
  assert.equal(result.perDaySat, 0)
  assert.equal(result.goMiningUsd, 807.09)
  assert.equal(result.sale.receivedUsd, 570)
  // Keeping it brings nothing at this payout, and a buyer never pays it back.
  assert.equal(result.sale.rewardDays, null)
  assert.equal(result.sale.fullPriceDays, null)
  assert.equal(result.buy.paybackDays, null)
  assert.equal(result.buy.goMiningPaybackDays, null)
  close(result.buy.difference, -0.257, 3)
  assert.equal(marketplacePlan([], { power: 10, efficiency: 12, discount: 20 }, market, { value: 150, unit: 'usd' }, 186.99), undefined)
})

test('a price in sat converts at the record’s BTC rate, and the seller’s sat are floored as GoMining does', () => {
  const sat = convertPrice(150, 'usd', RECORD.btcPriceUsd)
  assert.equal(sat, 304645)
  close(priceInUsd(sat, 'sat', RECORD.btcPriceUsd), 150, 2)
  assert.equal(convertPrice(304645, 'sat', RECORD.btcPriceUsd), 150)
  const result = plan(10, 12, 20, sat, 'sat')
  assert.equal(result.priceSat, 304645)
  // floor(304,645 × 0.95) = floor(289,412.75).
  assert.equal(result.sale.receivedSat, 289412)
  close(result.sale.receivedUsd, 142.5, 2)
  // Days of rewards are the same in either unit, less the fraction of a sat GoMining floors away.
  close(result.sale.rewardDays, 2578.8, 2)
  assert.equal(result.buy.paybackDays, 2715)
  // The latest sale in GoMining's feed on December 28: 10 TH at 12 W/TH for 0.00181935 BTC.
  const sale = plan(10, 12, 20, 181935, 'sat')
  close(sale.priceUsd, 89.58, 2)
  close(sale.buy.perThUsd, 8.96, 2)
  close(sale.buy.difference, -0.521, 3)
  assert.equal(sale.buy.paybackDays, 1622)
})

test('the commission comes off the price, and days of rewards divide by what the miner receives', () => {
  assert.equal(MARKETPLACE_FEE, 0.05)
  assert.equal(sellerReceives(150), 142.5)
  assert.equal(sellerReceives(1500), 1425)
  assert.equal(sellerReceives(600), 570)
  assert.equal(sellerReceives(200000, 'sat'), 190000)
  assert.equal(sellerReceives(304646, 'sat'), 289413)
  assert.equal(sellerReceives(19, 'sat'), 18)
  close(rewardDays(142.5, 0.0552578), 2578.82, 2)
  assert.equal(rewardDays(142.5, 0), null)
  assert.equal(rewardDays(142.5, -1), null)
  close(priceDifference(150, 186.99), -0.198, 3)
  close(priceDifference(200, 186.99), 0.07, 3)
  assert.equal(priceDifference(150, 0), null)
})

test('a step-down auction from $200, dropping $5 every 4 hours to $150', () => {
  assert.deepEqual({ ...MARKETPLACE_DEFAULTS }, { unit: 'usd', price: 150, start: 200, drop: 5, interval: 4, final: 150 })
  const auction = readAuction(200, 5, 4, 150)
  const schedule = auctionPlan(auction, 186.99)
  assert.equal(schedule.drops, 10)
  assert.equal(schedule.hours, 40)
  assert.deepEqual(plain(schedule.steps.map(step => [step.drop, step.hours, step.price])), [
    [0, 0, 200], [1, 4, 195], [2, 8, 190], [3, 12, 185], [4, 16, 180], [5, 20, 175],
    [6, 24, 170], [7, 28, 165], [8, 32, 160], [9, 36, 155], [10, 40, 150]
  ])
  assert.deepEqual({ ...schedule.firstBelow }, { drop: 3, hours: 12, price: 185, received: 175.75 })
  // A drop that doesn't divide the range stops at the final price.
  const uneven = auctionPlan(readAuction(200, 15, 24, 150), 186.99)
  assert.equal(uneven.drops, 4)
  assert.equal(uneven.hours, 96)
  assert.deepEqual(plain(uneven.steps.map(step => step.price)), [200, 185, 170, 155, 150])
  assert.equal(uneven.firstBelow.drop, 1)
  // Below from the start, and never below.
  assert.equal(auctionPlan(auction, 250).firstBelow.drop, 0)
  assert.equal(auctionPlan(auction, 150).firstBelow, null)
  // Decimal steps keep whole drops: 0.3 ÷ 0.1 is 3, not 4.
  assert.equal(auctionPlan(readAuction(0.5, 0.1, 1, 0.2), 0).drops, 3)
  // In sat, whole sat.
  const sat = auctionPlan(readAuction(406193, 10155, 4, 304646, 'sat'), 379771, 'sat')
  assert.equal(sat.drops, 10)
  assert.equal(sat.firstBelow.drop, 3)
  assert.equal(sat.steps.at(-1).price, 304646)
  assert.equal(sat.steps.at(-1).received, 289413)
})

test('the auction and price fields take only what GoMining could list', () => {
  assert.deepEqual({ ...readAuction(200, 5, 4, 150) }, { start: 200, drop: 5, interval: 4, final: 150 })
  assert.equal(readAuction(200, 5, 2, 150), null)
  assert.equal(readAuction(150, 5, 4, 150), null)
  assert.equal(readAuction(150, 5, 4, 200), null)
  assert.equal(readAuction(200, 0, 4, 150), null)
  assert.equal(readAuction(200, 250, 4, 150), null)
  assert.equal(readAuction(200, 5, 4, 0), null)
  assert.equal(readAuction('', 5, 4, 150), null)
  assert.equal(readAuction(200.5, 5, 4, 150, 'sat'), null)
  assert.equal(readAuction(200, 0.39, 1, 0.01), null)
  assert.ok(readAuction(MAX_AUCTION_DROPS + 1, 1, 1, 1))
  assert.equal(readAuction(MAX_AUCTION_DROPS + 2, 1, 1, 1), null)
  assert.equal(readPrice(150, 'usd'), 150)
  assert.equal(readPrice(0.5, 'usd'), 0.5)
  assert.equal(readPrice(0, 'usd'), null)
  assert.equal(readPrice('', 'usd'), null)
  assert.equal(readPrice(1.5, 'sat'), null)
  assert.equal(readPrice(304646, 'sat'), 304646)
})

test('GoMining’s sales feed keeps BTC sales of BTC miners, newest first, without user ids or wallets', () => {
  const entry = (createdAt, value, nft, extra = {}) => ({ id: 'x', createdAt, userId: 1, value, currency: 'BTC', type: 'nft-marketplace-payment', walletAddress: 'V01', data: [{ type: 'nft-marketplace-payment', nftType: { name: 'miner' }, ...nft }], ...extra })
  const sales = parseSales({
    data: {
      array: [
        entry('2026-12-28T21:17:00.000Z', 0.0179999, { nftPower: 159.0292, nftEnergyEfficiency: 15 }),
        entry('2026-12-28T21:20:19.692Z', 0.00181935, { nftPower: 10, nftEnergyEfficiency: 12 }),
        entry('2026-12-28T21:19:00.000Z', 0.0006, { nftPower: '4', nftEnergyEfficiency: '14.9355' }),
        entry('2026-12-28T21:18:00.000Z', 1360, { nftPower: 10, nftEnergyEfficiency: 12 }, { currency: 'GMT' }),
        entry('2026-12-28T21:18:00.000Z', 0.001, { nftPower: 10, nftEnergyEfficiency: 12, nftType: { name: 'avatar' } }),
        entry('2026-12-28T21:18:00.000Z', 0.001, { nftPower: 0, nftEnergyEfficiency: 12 }),
        entry('not a date', 0.001, { nftPower: 10, nftEnergyEfficiency: 12 }),
        { type: 'internal-payment', currency: 'GMT', value: 24.2, createdAt: '2026-12-28T21:20:51.976Z', data: [] }
      ]
    }
  })
  assert.deepEqual(plain(sales), [
    { at: '2026-12-28T21:20:19.692Z', sat: 181935, power: 10, efficiency: 12 },
    { at: '2026-12-28T21:19:00.000Z', sat: 60000, power: 4, efficiency: 14.9355 },
    { at: '2026-12-28T21:17:00.000Z', sat: 1799990, power: 159.0292, efficiency: 15 }
  ])
  assert.deepEqual(plain(parseSales(null)), [])
  assert.deepEqual(plain(parseSales({ data: {} })), [])
  // The page gets the latest sales and the rest by whole W/TH: 14.9355 W/TH counts as 15.
  const byEfficiency = salesByEfficiency(sales)
  assert.deepEqual(plain(byEfficiency), { 12: { count: 1, medianSatPerTh: 18194 }, 15: { count: 2, medianSatPerTh: 13159 } })
  const feed = salesFeed(sales, '2026-12-28T21:38:00.000Z')
  assert.equal(feed.readAt, '2026-12-28T21:38:00.000Z')
  assert.equal(feed.latest.length, 3)
  assert.equal(salesFeed([...Array(25)].map(() => sales[0]), 'x').latest.length, 10)
  const summary = salesSummary(byEfficiency, 12, RECORD.btcPriceUsd, 18.699)
  assert.equal(summary.count, 1)
  close(summary.medianPerThUsd, 8.96, 2)
  close(summary.difference, -0.521, 3)
  assert.equal(salesSummary(byEfficiency, 15, RECORD.btcPriceUsd, 10).count, 2)
  assert.deepEqual({ ...salesSummary(byEfficiency, 20, RECORD.btcPriceUsd, 8.84) }, { count: 0, medianPerThUsd: null, difference: null })
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([4, 1, 2, 3]), 2.5)
  assert.equal(median([]), null)
})

test('a sale is compared with GoMining’s price only from 12 to 20 W/TH', () => {
  // 10 TH at 12 W/TH for 181,935 sat is $89.58, $8.96 per TH against GoMining's $18.70.
  close(saleDifference({ at: '2026-12-28T21:20:00.000Z', sat: 181935, power: 10, efficiency: 12 }, RECORD.btcPriceUsd, minerPrice), -0.521, 3)
  // 20.4 W/TH rounds to 20, which GoMining prices: 100 TH for $807.09.
  const twenty = saleDifference({ at: '2026-12-28T21:00:00.000Z', sat: 1639195, power: 100, efficiency: 20.4 }, RECORD.btcPriceUsd, minerPrice)
  close(twenty, 0, 3)
  // GoMining has no price at 28 W/TH, and none at 11 W/TH: no comparison rather than one at 20 or 12 W/TH.
  assert.equal(saleDifference({ at: '2026-12-28T21:10:00.000Z', sat: 437700, power: 100, efficiency: 28 }, RECORD.btcPriceUsd, minerPrice), null)
  assert.equal(saleDifference({ at: '2026-12-28T21:10:00.000Z', sat: 437700, power: 100, efficiency: 20.5 }, RECORD.btcPriceUsd, minerPrice), null)
  assert.equal(saleDifference({ at: '2026-12-28T21:10:00.000Z', sat: 437700, power: 100, efficiency: 11.4 }, RECORD.btcPriceUsd, minerPrice), null)
  // Every language's table intro says why.
  for (const locale of Object.keys(LOCALES)) {
    assert.match(marketplaceCopy[locale].salesIntro('x'), /12\D+20 W\/TH/, locale)
  }
})

test('the page keeps the hour-long CDN cache only with payouts and a reading of the sales feed', () => {
  assert.equal(marketplaceCacheControl(true, '2026-12-28T21:38:00.000Z'), CDN_CACHE_CONTROL)
  // The feed couldn't be read: a reload brings the sales back within a minute.
  assert.equal(marketplaceCacheControl(true, null), SHORT_CDN_CACHE_CONTROL)
  assert.equal(marketplaceCacheControl(true, undefined), SHORT_CDN_CACHE_CONTROL)
  assert.equal(marketplaceCacheControl(false, '2026-12-28T21:38:00.000Z'), SHORT_CDN_CACHE_CONTROL)
  assert.match(SHORT_CDN_CACHE_CONTROL, /s-maxage=60\b/)
})

test('the page has GoMining’s word for the marketplace in each language’s address, title and H1', () => {
  const words = { en: 'marketplace', de: 'marktplatz', es: 'mercado', pt: 'mercado', fr: 'place de marché', it: 'mercato', pl: 'rynk' }
  const paths = { en: '/marketplace-calculator', de: '/de/marktplatz-rechner', es: '/es/calculadora-mercado', pt: '/pt/calculadora-mercado', fr: '/fr/calculateur-place-de-marche', it: '/it/calcolatore-mercato', pl: '/pl/kalkulator-rynku' }
  assert.deepEqual({ ...MARKETPLACE_PATHS }, paths)
  const shape = value => Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).sort() : typeof value
  const keys = Object.keys(marketplaceCopy.en).sort()
  const descriptions = new Set()
  for (const [locale, path] of Object.entries(paths)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    const copy = marketplaceCopy[locale]
    assert.deepEqual(Object.keys(copy).sort(), keys, `${locale} keys`)
    for (const key of keys) {
      assert.deepEqual(plain(shape(copy[key])), plain(shape(marketplaceCopy.en[key])), `${locale} ${key}`)
    }
    assert.deepEqual(plain(copy.blocks.map(block => block.source)), plain(marketplaceCopy.en.blocks.map(block => block.source)))
    // GoMining's Telegram posts are quoted in English everywhere.
    assert.deepEqual(plain(copy.bought.map(item => [item.source, item.quote])), plain(marketplaceCopy.en.bought.map(item => [item.source, item.quote])))
    assert.equal(copy.btcQuote, marketplaceCopy.en.btcQuote)
    assert.equal(copy.instantQuote, marketplaceCopy.en.instantQuote)
    const word = words[locale]
    assert.ok(copy.title.toLowerCase().includes(word), `${locale} title`)
    assert.ok(`${copy.headingPrefix} ${copy.heading}`.toLowerCase().includes(word), `${locale} H1`)
    assert.ok(copy.description.length <= 170, `${locale} description is ${copy.description.length} characters`)
    descriptions.add(copy.description)
    // The page's own text never reuses GoMining's German and Polish sell buttons.
    const own = JSON.stringify({ ...copy, blocks: copy.blocks.map(block => ({ ...block, quote: '' })) })
    assert.ok(!/Bergmann verkaufen|Sprzedam górnika/i.test(own), `${locale} keeps GoMining's sell button out of its own text`)
    // The header keeps its ten links; the footer links the page in the visitor's language.
    assert.equal(navigationPages(locale).length, 10)
    assert.ok(!navigationPages(locale).some(entry => entry.basePath === paths.en))
    const footer = navigationPages(locale, { footer: true }).find(entry => entry.basePath === paths.en)
    assert.equal(footer.path, path)
    if (locale !== 'en') {
      assert.ok(loadModule(`data/locales/${locale}`).default.navigation.labels[paths.en], `${locale} footer label`)
      assert.ok(copy.englishPost, `${locale} says the Telegram quotes are in English`)
    }
    const sources = marketplaceSources(locale)
    assert.equal(sources.app.url, `https://app.gomining.com/assets/i18n/${locale}.json`)
    assert.equal(sources.app.hreflang, LOCALES[locale].tag)
    assert.match(sources.auction.url, /^https:\/\/docs\.gomining\.com\/(en|de|es|pt-BR|fr|it)\/product\/miners\/marketplace\/step-down-auction$/)
    // The payback guide's resale risk line links the page, and keeps its text.
    assert.ok(paybackGuide[locale].risk.marketplace, `${locale} guide link text`)
  }
  assert.equal(descriptions.size, 7)
  assert.equal(SITEMAP_PAGES.length, 92)
  assert.equal(paybackGuide.en.risk.resale, 'Resale depends on a buyer.')
  // Polish says which quotes are translated from English.
  assert.match(marketplaceCopy.pl.sourcesLanguage, /przetłumaczone/)
})

test('counts read in each language’s plural', () => {
  assert.equal(marketplaceCopy.en.days(1, '1'), '1 day')
  assert.equal(marketplaceCopy.en.days(2715, '2,715'), '2,715 days')
  assert.equal(marketplaceCopy.de.hours(1, '1'), '1 Stunde')
  assert.equal(marketplaceCopy.de.dropCount(10, '10'), '10 Preissenkungen')
  assert.equal(marketplaceCopy.fr.days(1.5, '1,5'), '1,5 jour')
  assert.equal(marketplaceCopy.pl.days(1, '1'), '1 dzień')
  assert.equal(marketplaceCopy.pl.days(2715, '2715'), '2715 dni')
  assert.equal(marketplaceCopy.pl.days(2578.82, '2578,82'), '2578,82 dnia')
  assert.equal(marketplaceCopy.pl.dropCount(3, '3'), '3 obniżki')
  assert.equal(marketplaceCopy.pl.dropCount(10, '10'), '10 obniżek')
  assert.equal(marketplaceCopy.pl.hoursOption(4), '4 godziny')
  assert.equal(marketplaceCopy.pl.hoursOption(24), '24 godziny')
  assert.equal(marketplaceCopy.pl.hoursOption(1), '1 godzinę')
})
