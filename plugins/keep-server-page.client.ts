import { getNuxtClientPayload } from '#app/composables/payload'

// When a page's script fails to load in the browser (a dropped request, or HTML cached before a
// deploy that asks for chunks the new build no longer has), Nuxt's first client navigation fails and
// it swaps the server-rendered page for error.vue, robots noindex included. Google renders pages
// like that, so it dropped calculators from its index although the server sent them whole.
//
// The router plugin settles that first navigation in its own app:created hook, which runs before
// this one. If it ended in an error the server did not render, stopping here keeps Nuxt from
// mounting: the page stays as the server sent it, readable and indexable, though no longer
// interactive. Nuxt's chunk-reload plugin has already asked for one reload by then. An error the
// server rendered, such as a 404, is still mounted and shown as before.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:created', async () => {
    if (nuxtApp.payload.serverRendered && nuxtApp.payload.error && !(await getNuxtClientPayload())?.error) {
      throw new Error('[gmt] the page could not load its scripts, so the server-rendered page stays')
    }
  })
})
