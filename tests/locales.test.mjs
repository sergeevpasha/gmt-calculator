import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { findLocalizedPage } = loadModule('data/locales/routes')
const { localeFormats, parseDecimalInput } = loadModule('data/locales/format')
const { navigationPages } = loadModule('data/pages')

test('the same locale pair serves either spelling of a page with a trailing slash', () => {
  for (const [en, de] of [['/', '/de/'], ['/rewards', '/de/rewards']]) {
    for (const [path, locale] of [[en, 'en'], [de, 'de']]) {
      const page = findLocalizedPage(path)
      assert.equal(page.locale, locale)
      assert.equal(page.paths.en, en)
      assert.equal(page.paths.de, de)
      assert.equal(findLocalizedPage(path.replace(/\/$/, '') + '/').locale, locale)
    }
  }
  assert.equal(findLocalizedPage('/upgrade-calculator'), undefined)
  assert.equal(findLocalizedPage('/de/upgrade-calculator'), undefined)
  const german = navigationPages('de')
  assert.equal(german.find(page => page.basePath === '/rewards').path, '/de/rewards')
  const upgrades = german.find(page => page.basePath === '/upgrade-calculator')
  assert.equal(upgrades.path, '/upgrade-calculator')
  assert.equal(upgrades.language, 'en')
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

test('German decimal inputs preserve fractions, grouping and zero', () => {
  for (const [raw, expected] of [['1.234,56', 1234.56], ['1.000', 1000], ['10,5', 10.5], [',5', 0.5], ['-2,5', -2.5], ['0', 0], ['0,', 0]]) {
    assert.equal(parseDecimalInput(raw), expected)
  }
  for (const raw of ['', ',', '12.34', '10,5,0', '3x', 'Infinity', '9'.repeat(400)]) {
    assert.equal(parseDecimalInput(raw), '')
  }
})
