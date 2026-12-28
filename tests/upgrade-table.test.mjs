import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import typescript from 'typescript'
import { computed, createSSRApp, shallowRef } from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import { loadModule } from './load-module.mjs'

const { localeFormats } = loadModule('data/locales/format')
const { LOCALES } = loadModule('data/locales/routes')
const { marketSnapshot } = loadModule('data/gomining')
const { upgradeOptions } = loadModule('composables/useInvest').useInvest(() => marketSnapshot)
const { protectionCopy } = loadModule('data/locales/protection')
const nodeRequire = createRequire(import.meta.url)
const require = name => name.startsWith('~/') ? loadModule(name.slice(2)) : nodeRequire(name)
// Each cell's text, without the comment Vue leaves for a second payback line it does not show.
const cellsOf = html => Array.from(html.matchAll(/<td[^>]*>(.*?)<\/td>/gs), match => match[1].replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, '|').split('|').map(part => part.trim()).filter(Boolean).join(' / '))
const source = readFileSync(new URL('../components/UpgradeOptionsTable.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const { content } = compileScript(descriptor, { id: 'upgrade-table', inlineTemplate: true, templateOptions: { ssr: true } })
const { outputText } = typescript.transpileModule(content, { compilerOptions: { module: typescript.ModuleKind.CommonJS } })

test('both upgrade tables render localized daily savings separately from prices and zero savings', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const formats = localeFormats(locale)
    const copy = loadModule(`data/locales/${locale}`).default
    const useSiteLocale = () => ({ formats: shallowRef(formats), copy: shallowRef(copy), locale: shallowRef(locale) })
    const exports = {}
    vm.runInNewContext(outputText, { exports, require, useSiteLocale, computed })
    for (const [showMinerValue, efficiency, discount, saving] of [
      [true, 20, 0, formats.money(0.0012, 4)],
      [false, 15, 10, formats.money(0.00108, 5)],
      [false, 20, 99.9999, `&lt; ${formats.money(0.00000001, 8)}`],
      [true, 20, 100, formats.money(0)]
    ]) {
      const option = upgradeOptions(efficiency, 1, discount)[0]
      const html = await renderToString(createSSRApp(exports.default, { options: [option], showMinerValue }))
      const cells = cellsOf(html)
      const payback = discount === 100 ? '—' : `${formats.number(option.paybackDays, 0)} ${copy.results.days}`
      // The snapshot's payout is above maintenance, so each upgrade adds its full fee saving.
      // What it adds prints to three significant digits, so a figure below the saving's eight decimals stays visible.
      const added = discount === 99.9999 ? formats.money(option.addedPerDay, 2, 10) : saving
      const expected = [formats.money(option.cost), saving, added, payback]
      if (showMinerValue) { expected.push(formats.money(option.minerValue)) }
      assert.deepEqual(cells, expected, `${locale} at ${discount}% off`)
    }
  }
})

test('an upgrade that leaves the miner protected adds nothing and never pays back, with the protection-off payback below', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const formats = localeFormats(locale)
    const copy = loadModule(`data/locales/${locale}`).default
    const protection = protectionCopy[locale]
    const useSiteLocale = () => ({ formats: shallowRef(formats), copy: shallowRef(copy), locale: shallowRef(locale) })
    const exports = {}
    vm.runInNewContext(outputText, { exports, require, useSiteLocale, computed })
    // 10 sat per TH is far below maintenance at 19 and 20 W/TH.
    const option = upgradeOptions(20, 1, 0, 0, { satoshiReward: 10, btcPrice: marketSnapshot.btcPriceUsd })[0]
    assert.equal(option.addedPerDay, 0)
    const html = await renderToString(createSSRApp(exports.default, { options: [option] }))
    const [cost, saving, added, payback] = cellsOf(html)
    assert.equal(cost, formats.money(option.cost))
    assert.equal(saving, formats.money(0.0012, 4))
    assert.equal(added, formats.money(0))
    assert.equal(payback, `${protection.never} / ${protection.offPayback(`${formats.number(option.feePaybackDays, 0)} ${copy.results.days}`)}`)
    assert.ok(html.includes(protection.added), `${locale} column heading`)
  }
})
