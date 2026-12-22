import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import typescript from 'typescript'
import { createSSRApp, shallowRef } from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import { loadModule } from './load-module.mjs'

const { localeFormats } = loadModule('data/locales/format')
const { LOCALES } = loadModule('data/locales/routes')
const { marketSnapshot } = loadModule('data/gomining')
const { upgradeOptions } = loadModule('composables/useInvest').useInvest(() => marketSnapshot)
const source = readFileSync(new URL('../components/UpgradeOptionsTable.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const { content } = compileScript(descriptor, { id: 'upgrade-table', inlineTemplate: true, templateOptions: { ssr: true } })
const { outputText } = typescript.transpileModule(content, { compilerOptions: { module: typescript.ModuleKind.CommonJS } })

test('both upgrade tables render localized daily savings separately from prices and zero savings', async () => {
  for (const locale of Object.keys(LOCALES)) {
    const formats = localeFormats(locale)
    const copy = loadModule(`data/locales/${locale}`).default
    const useSiteLocale = () => ({ formats: shallowRef(formats), copy: shallowRef(copy) })
    const exports = {}
    vm.runInNewContext(outputText, { exports, require: createRequire(import.meta.url), useSiteLocale })
    for (const [showMinerValue, efficiency, discount, saving] of [
      [true, 20, 0, formats.money(0.0012, 4)],
      [false, 15, 10, formats.money(0.00108, 5)],
      [false, 20, 99.9999, `&lt; ${formats.money(0.00000001, 8)}`],
      [true, 20, 100, formats.money(0)]
    ]) {
      const option = upgradeOptions(efficiency, 1, discount)[0]
      const html = await renderToString(createSSRApp(exports.default, { options: [option], showMinerValue }))
      const cells = Array.from(html.matchAll(/<td[^>]*>([^<]*)<\/td>/g), match => match[1])
      const payback = discount === 100 ? '—' : `${formats.number(option.paybackDays, 0)} ${copy.results.days}`
      const expected = [formats.money(option.cost), saving, payback]
      if (showMinerValue) { expected.push(formats.money(option.minerValue)) }
      assert.deepEqual(cells, expected, `${locale} at ${discount}% off`)
    }
  }
})
