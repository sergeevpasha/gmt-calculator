import { CDN_CACHE_CONTROL } from '~/data/cache'
import { SITEMAP_PAGES } from '~/data/pages'
import { SITE_URL } from '~/data/site'

// List every page in data/pages.ts and date market pages by the latest recorded figures.
// The CDN keeps the answer for an hour.
export default defineEventHandler(async (event) => {
  const [points, market] = await Promise.all([readMarketHistory(), readStoredMarket()])
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', CDN_CACHE_CONTROL)
  return renderSitemap({
    siteUrl: SITE_URL,
    pages: SITEMAP_PAGES,
    builtAt: useRuntimeConfig().builtAt,
    latestPayout: points[points.length - 1]?.date,
    latestPrice: market?.fetchedAt.slice(0, 10)
  })
})
