import { CDN_CACHE_CONTROL } from '~/data/cache'
import { SITE_PAGES } from '~/data/pages'
import { SITE_URL } from '~/data/site'

// Generated rather than kept in public/ so it lists every page in data/pages.ts and dates the payout
// pages by the newest recorded payout. The series read is one Redis call, and the CDN keeps the answer
// for an hour, so crawlers fetching it do not reach the store.
export default defineEventHandler(async (event) => {
  const points = await readMarketHistory()
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', CDN_CACHE_CONTROL)
  return renderSitemap({
    siteUrl: SITE_URL,
    pages: SITE_PAGES,
    builtAt: useRuntimeConfig().builtAt,
    latestPayout: points[points.length - 1]?.date
  })
})
