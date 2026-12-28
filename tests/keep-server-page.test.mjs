import assert from 'node:assert/strict'
import * as path from 'node:path'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

// Runs the plugin against a stand-in Nuxt app and returns its app:created hook, which entry.js awaits
// before it mounts: a rejection there means Nuxt leaves the server-rendered page in place.
function appCreated ({ serverRendered = true, clientError = null, serverError = null } = {}) {
  const hooks = {}
  const nuxtApp = { payload: { serverRendered, error: clientError }, hook: (name, fn) => { hooks[name] = fn } }
  const plugin = loadModule('plugins/keep-server-page.client', { defineNuxtPlugin: setup => setup }, {
    '#app/composables/payload': { getNuxtClientPayload: () => Promise.resolve(serverError ? { error: serverError } : {}) }
  })
  plugin.default(nuxtApp)
  return hooks['app:created']
}

const failedChunk = { statusCode: 500, message: 'Failed to fetch dynamically imported module: /_nuxt/maintenance-fee-calculator.js' }
const notFound = { statusCode: 404, statusMessage: 'Page not found: /nowhere' }

test('a page whose scripts fail to load keeps the server-rendered page instead of mounting the error page', async () => {
  await assert.rejects(appCreated({ clientError: failedChunk })(), /server-rendered page stays/)
})

test('an error the server rendered, such as a 404, still mounts the error page', async () => {
  await assert.doesNotReject(appCreated({ clientError: notFound, serverError: notFound })())
})

test('a page that loads normally mounts as usual', async () => {
  await assert.doesNotReject(appCreated()())
})

test('a page the server did not render is left to Nuxt', async () => {
  await assert.doesNotReject(appCreated({ serverRendered: false, clientError: failedChunk })())
})

test('the build manifest that every page fetched before its first navigation is turned off', () => {
  const { default: config } = loadModule('nuxt.config', { defineNuxtConfig: config => config, process: { env: {} } }, {
    'node:path': path,
    './server/indexnow-key': { findIndexNowKey: () => '' }
  })
  assert.equal(config.experimental.appManifest, false)
  assert.equal(config.routeRules, undefined, 'route rules would need the app manifest on the client')
})
