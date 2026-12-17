import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { findLocalizedPage } = loadModule('data/locales/routes')
const { localeFormats, parseDecimalInput } = loadModule('data/locales/format')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const { estimateVip, optionalNumber } = loadModule('utils/maintenance')

test('each localized route serves either spelling and has one canonical sitemap entry', () => {
  const guides = { en: '/is-gomining-worth-it', de: '/de/lohnt-sich-gomining', es: '/es/es-rentable-gomining', pt: '/pt/gomining-vale-a-pena', fr: '/fr/gomining-est-il-rentable', it: '/it/quanto-si-guadagna-con-gomining', pl: '/pl/czy-warto-gomining' }
  const maintenance = { en: '/maintenance-fee-calculator', de: '/de/wartungskosten-rechner', es: '/es/calculadora-tarifas-mantenimiento', pt: '/pt/calculadora-taxas-de-manutencao', fr: '/fr/calculateur-frais-de-maintenance', it: '/it/calcolatore-costi-di-manutenzione', pl: '/pl/kalkulator-oplat-za-utrzymanie' }
  const upgrades = { en: '/upgrade-calculator', de: '/de/upgrade-rechner', es: '/es/calculadora-mejoras', pt: '/pt/calculadora-de-melhorias', fr: '/fr/calculateur-ameliorations', it: '/it/calcolatore-upgrade', pl: '/pl/kalkulator-ulepszen' }
  const reinvestment = { en: '/reinvestment-calculator', de: '/de/reinvestitionsrechner', es: '/es/calculadora-reinversion', pt: '/pt/calculadora-de-reinvestimento', fr: '/fr/calculateur-reinvestissement', it: '/it/calcolatore-reinvestimento', pl: '/pl/kalkulator-reinwestycji' }
  for (const paths of [
    { en: '/', de: '/de/', es: '/es/', pt: '/pt/', fr: '/fr/', it: '/it/', pl: '/pl/' },
    { en: '/rewards', de: '/de/rewards', es: '/es/rewards', pt: '/pt/rewards', fr: '/fr/rewards', it: '/it/rewards', pl: '/pl/rewards' },
    guides,
    maintenance,
    upgrades,
    reinvestment
  ]) {
    for (const [locale, path] of Object.entries(paths)) {
      const page = findLocalizedPage(path)
      assert.equal(page.locale, locale)
      assert.equal(page.canonicalPath, path)
      assert.equal(JSON.stringify(page.paths), JSON.stringify(paths))
      assert.equal(findLocalizedPage(path.replace(/\/$/, '')).locale, locale)
      assert.equal(findLocalizedPage(path.replace(/\/$/, '') + '/').locale, locale)
      assert.equal(SITEMAP_PAGES.filter(page => page.path === path).length, 1)
    }
  }
  for (const locale of ['de', 'es', 'pt', 'fr', 'it', 'pl']) {
    assert.equal(findLocalizedPage(`/${locale}/upgrade-calculator`), undefined)
    const nav = navigationPages(locale)
    assert.equal(nav.find(page => page.basePath === '/rewards').path, `/${locale}/rewards`)
    const guide = nav.find(page => page.basePath === '/is-gomining-worth-it')
    assert.equal(guide.path, guides[locale] ?? guides.en)
    assert.equal(guide.language, Object.hasOwn(guides, locale) ? locale : 'en')
    const fees = nav.find(page => page.basePath === maintenance.en)
    assert.equal(fees.path, maintenance[locale] ?? maintenance.en)
    assert.equal(fees.language, Object.hasOwn(maintenance, locale) ? locale : 'en')
    const upgrade = nav.find(page => page.basePath === upgrades.en)
    assert.equal(upgrade.path, upgrades[locale])
    assert.equal(upgrade.language, locale)
    const reinvest = nav.find(page => page.basePath === reinvestment.en)
    assert.equal(reinvest.path, reinvestment[locale])
    assert.equal(reinvest.language, locale)
  }
})

test('German formatting uses USD, decimal commas and UTC dates', () => {
  const en = localeFormats('en')
  const de = localeFormats('de')
  assert.equal(en.money(1234.56), '$1,234.56')
  assert.match(de.money(1234.56), /^1\.234,56\s\$$/)
  assert.equal(de.number(0.04, 4, 4), '0,0400')
  assert.match(de.percent(0.125), /^12,5\s%$/)
  const payout = '2026-09-09T23:30:00Z'
  assert.match(de.date(payout), /^9\. Sept?\.? 2026$/)
  assert.equal(en.date(payout), 'Sep 9, 2026')
})

test('Spanish formatting uses USD, decimal commas and UTC dates', () => {
  const es = localeFormats('es')
  assert.match(es.money(12345.67), /^12\.345,67\sUS\$$/)
  assert.equal(es.number(0.04, 4, 4), '0,0400')
  assert.match(es.percent(0.125), /^12,5\s%$/)
  assert.equal(es.date('2026-09-09T23:30:00Z'), '9 sept 2026')
})

test('Brazilian Portuguese formatting uses USD, decimal commas and UTC dates', () => {
  const pt = localeFormats('pt')
  assert.match(pt.money(1234.56), /^US\$\s1\.234,56$/)
  assert.equal(pt.number(0.04, 4, 4), '0,0400')
  assert.equal(pt.percent(0.125), '12,5%')
  assert.equal(pt.date('2026-09-10T00:30:00Z', { day: 'numeric', month: 'long', year: 'numeric' }), '10 de setembro de 2026')
})

test('decimal-comma inputs preserve fractions, grouping and zero', () => {
  for (const [raw, expected] of [['1.234,56', 1234.56], ['1.000', 1000], ['10,5', 10.5], [',5', 0.5], ['-2,5', -2.5], ['0', 0], ['0,', 0]]) {
    assert.equal(parseDecimalInput(raw), expected)
  }
  for (const raw of ['', ',', '12.34', '10,5,0', '3x', 'Infinity', '9'.repeat(400)]) {
    assert.equal(parseDecimalInput(raw), '')
  }
})

test('optional localized discounts distinguish malformed input from blank and zero', () => {
  for (const locale of ['de', 'es', 'pt', 'fr', 'it', 'pl']) {
    for (const [raw, expected] of [['', 0], ['0', 0], ['0,00', 0], ['4,25', 4.25], ['0,75', 0.75]]) {
      const value = parseDecimalInput(raw, locale, true)
      assert.equal(optionalNumber(value), expected)
      assert.equal(estimateVip(0, 0, 'none', { 'Bronze I': value }).discountPercent, expected)
    }
    for (const raw of ['4.25', '0.75', '4,2,5', 'text', ' ']) {
      const value = parseDecimalInput(raw, locale, true)
      assert.equal(value, raw)
      assert.equal(optionalNumber(value), NaN)
      assert.equal(estimateVip(0, 0, 'none', { 'Bronze I': value }).discountPercent, NaN)
    }
  }
})

test('French formatting and input support decimal commas and space grouping', () => {
  const fr = localeFormats('fr')
  assert.equal(fr.money(1234.56), '1\u202f234,56\u00a0$US')
  assert.equal(fr.number(0.04, 4, 4), '0,0400')
  assert.equal(fr.date('2026-09-09T23:30:00Z'), '9 sept. 2026')
  assert.equal(parseDecimalInput(fr.number(1234.56), 'fr'), 1234.56)
  for (const [raw, expected] of [['1 234,56', 1234.56], ['1\u00a0234,56', 1234.56], ['10,5', 10.5], [',5', 0.5], ['0,', 0]]) {
    assert.equal(parseDecimalInput(raw, 'fr'), expected)
  }
  for (const raw of ['12 34,56', '1.234,56', '1,2 34', '10,5,0']) {
    assert.equal(parseDecimalInput(raw, 'fr'), '')
  }
})

test('Italian formatting uses USD and UTC dates and accepts Italian decimal input', () => {
  const it = localeFormats('it')
  assert.match(it.money(12345.67), /^12\.345,67\sUSD$/)
  assert.equal(it.number(0.04, 4, 4), '0,0400')
  assert.equal(it.percent(0.125), '12,5%')
  assert.equal(it.date('2026-09-09T23:30:00Z'), '9 set 2026')
  assert.equal(parseDecimalInput('1.234,56', 'it'), 1234.56)
  assert.equal(parseDecimalInput('10,5', 'it'), 10.5)
  assert.equal(parseDecimalInput('1,234.56', 'it'), '')
})

test('Polish formatting uses USD and UTC dates and accepts space-grouped decimal input', () => {
  const pl = localeFormats('pl')
  assert.equal(pl.money(12345.67), '12\u00a0345,67\u00a0USD')
  assert.equal(pl.number(0.04, 4, 4), '0,0400')
  assert.equal(pl.percent(0.125), '12,5%')
  assert.equal(pl.date('2026-09-09T23:30:00Z', { timeZone: 'Europe/Warsaw', day: 'numeric', month: 'short', year: 'numeric' }), '9 wrz 2026')
  assert.equal(parseDecimalInput(pl.number(12345.67), 'pl'), 12345.67)
  for (const raw of ['1234,56', '1 234,56', '1\u00a0234,56', '1\u202f234,56']) {
    assert.equal(parseDecimalInput(raw, 'pl'), 1234.56)
  }
  for (const raw of ['12 34,56', '1.234,56', '1,234.56', '1,2 34']) {
    assert.equal(parseDecimalInput(raw, 'pl'), '')
  }
})

test('every language edition explains the latest payout change with both dates', () => {
  const now = { date: 'DATE-NOW', sats: '42', usd: '$0.04' }
  const then = { date: 'DATE-THEN', sats: '44', usd: '$0.05' }
  const delta = { sats: '−2', satPercent: '−4.5%', usd: '−$0.01', usdPercent: '−20%' }
  for (const locale of ['en', 'de', 'es', 'pt', 'fr', 'it', 'pl']) {
    const { rewards } = loadModule(`data/locales/${locale}`).default
    const paid = rewards.dayPaid(now, then, delta)
    for (const part of ['DATE-NOW', 'DATE-THEN', '−2', '−4.5%', '−$0.01', '−20%']) {
      assert.ok(paid.includes(part), `${locale} dayPaid lacks ${part}`)
    }
    assert.ok(rewards.daySame('DATE-NOW', '42', '$0.04', 'DATE-THEN').includes('DATE-THEN'), locale)
    assert.ok(rewards.dayGap('A', 'B', 'DATE-THEN').includes('B'), locale)
    assert.ok(!rewards.dayGap('A', 'A', 'DATE-THEN').includes('A to A'), locale)
    assert.ok(rewards.dayOnly('DATE-NOW').includes('DATE-NOW'), locale)
    assert.ok(rewards.dayNetworkSame('46.87').includes('46.87'), locale)
    assert.ok(rewards.dayPriceSame('$44,752').includes('$44,752'), locale)
    for (const key of ['dayTitle', 'dayNetworkLabel', 'dayPriceLabel', 'dayFeeLabel', 'daySum']) {
      assert.equal(typeof rewards[key], 'string', `${locale} ${key}`)
    }
  }
})
