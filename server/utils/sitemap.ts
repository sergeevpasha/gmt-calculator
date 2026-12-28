import type { SitePage } from '~/data/pages'
import { SITEMAP_PAGES } from '~/data/pages'
import { SITE_URL } from '~/data/site'

export interface SitemapInput {
  siteUrl: string
  pages: SitePage[]
  // When this build was made, ISO 8601: the last change to any page's code or copy.
  builtAt: string
  // GoMining's date of the latest recorded payout, YYYY-MM-DD, if any has been recorded.
  latestPayout?: string
  // UTC date the latest daily catalog was fetched, YYYY-MM-DD, if available.
  latestPrice?: string
}

export interface SitemapEntry {
  url: string
  // The sitemap's lastmod, YYYY-MM-DD.
  lastmod: string
  // The same moment at its full precision: the whole build time for a page dated by its deploy,
  // so two deploys on one day still tell apart. ISO 8601 strings compare in time order.
  modifiedAt: string
}

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// For market pages, use the date of the latest reading when it is newer than the build.
export function modifiedAt (page: SitePage, builtAt: string, latestPayout?: string, latestPrice?: string): string {
  if (page.changesWith === 'deploy') { return builtAt }
  const latest = page.changesWith === 'payout' ? latestPayout : latestPrice
  return latest && latest > builtAt.slice(0, 10) ? latest : builtAt
}

export function lastModified (page: SitePage, builtAt: string, latestPayout?: string, latestPrice?: string): string {
  return modifiedAt(page, builtAt, latestPayout, latestPrice).slice(0, 10)
}

export function sitemapEntries ({ siteUrl, pages, builtAt, latestPayout, latestPrice }: SitemapInput): SitemapEntry[] {
  return pages.map((page) => {
    const modified = modifiedAt(page, builtAt, latestPayout, latestPrice)
    return { url: `${siteUrl}${page.path}`, lastmod: modified.slice(0, 10), modifiedAt: modified }
  })
}

export function renderSitemap (input: SitemapInput): string {
  const urls = sitemapEntries(input).map(({ url, lastmod }) => [
    '  <url>',
    `    <loc>${escapeXml(url)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '  </url>'
  ].join('\n'))
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}

// Every page of the site dated by the latest recorded figures. sitemap.xml renders it, and the daily
// cron sends IndexNow the addresses in it that changed, so the two always agree.
export async function readSitemapInput (): Promise<SitemapInput> {
  const [points, market] = await Promise.all([readMarketHistory(), readStoredMarket()])
  return {
    siteUrl: SITE_URL,
    pages: SITEMAP_PAGES,
    builtAt: useRuntimeConfig().builtAt,
    latestPayout: points[points.length - 1]?.date,
    latestPrice: market?.fetchedAt.slice(0, 10)
  }
}
