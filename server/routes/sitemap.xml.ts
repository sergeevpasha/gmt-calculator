import { CDN_CACHE_CONTROL } from '~/data/cache'

// List every page in data/pages.ts and date market pages by the latest recorded figures.
// The CDN keeps the answer for an hour.
export default defineEventHandler(async (event) => {
  const input = await readSitemapInput()
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', CDN_CACHE_CONTROL)
  return renderSitemap(input)
})
