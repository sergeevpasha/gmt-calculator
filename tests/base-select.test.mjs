import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import typescript from 'typescript'
import { createSSRApp } from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

const source = readFileSync(new URL('../components/forms/BaseSelect.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const { content } = compileScript(descriptor, { id: 'base-select', inlineTemplate: true, templateOptions: { ssr: true } })
const { outputText } = typescript.transpileModule(content, { compilerOptions: { module: typescript.ModuleKind.CommonJS } })
const exports = {}
vm.runInNewContext(outputText, { exports, require: createRequire(import.meta.url) })

test('BaseSelect server-renders only the option matching its numeric model as selected', async () => {
  const app = createSSRApp(exports.default, {
    id: 'frequency',
    label: 'Buy more TH',
    modelValue: 7,
    options: [{ value: 1, label: 'Daily' }, { value: 7, label: 'Every 7 days' }, { value: 30, label: 'Every 30 days' }]
  })
  app.component('AppIcon', () => null)

  const html = await renderToString(app)
  assert.deepEqual(html.match(/<option[^>]*\bselected\b[^>]*>[^<]*<\/option>/g), [
    '<option value="7" selected>Every 7 days</option>'
  ])
})
