import type { MaybeRefOrGetter } from 'vue'

// A page's own title and description, everywhere they are read: the tab title, search results and link
// previews. nuxt.config.ts holds the site-wide defaults the home page uses; a page that calls this
// replaces all six tags, so a shared link never previews with another page's wording.
//
// Plain useHead rather than useSeoMeta: useHead is in every page's bundle already, while useSeoMeta
// brings about 2 kB of gzipped key mappings into the shared entry chunk, the calculator's included.
export function usePageMeta (title: MaybeRefOrGetter<string>, description: MaybeRefOrGetter<string>) {
  useHead(() => {
    const pageTitle = toValue(title)
    const pageDescription = toValue(description)
    return {
      title: pageTitle,
      meta: [
        { name: 'description', content: pageDescription },
        { property: 'og:title', content: pageTitle },
        { property: 'og:description', content: pageDescription },
        { name: 'twitter:title', content: pageTitle },
        { name: 'twitter:description', content: pageDescription }
      ]
    }
  })
}
