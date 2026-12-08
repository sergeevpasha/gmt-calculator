import type { SitePage } from '~/data/pages'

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

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// For market pages, use the date of the latest reading when it is newer than the build.
export function lastModified (page: SitePage, builtAt: string, latestPayout?: string, latestPrice?: string): string {
  const built = builtAt.slice(0, 10)
  if (page.changesWith === 'deploy') { return built }
  const latest = page.changesWith === 'payout' ? latestPayout : latestPrice
  return latest && latest > built ? latest : built
}

export function renderSitemap ({ siteUrl, pages, builtAt, latestPayout, latestPrice }: SitemapInput): string {
  const urls = pages.map(page => [
    '  <url>',
    `    <loc>${escapeXml(`${siteUrl}${page.path}`)}</loc>`,
    `    <lastmod>${lastModified(page, builtAt, latestPayout, latestPrice)}</lastmod>`,
    '  </url>'
  ].join('\n'))
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}
