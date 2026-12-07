import type { SitePage } from '~/data/pages'

export interface SitemapInput {
  siteUrl: string
  pages: SitePage[]
  // When this build was made, ISO 8601: the last change to any page's code or copy.
  builtAt: string
  // GoMining's date of the latest recorded payout, YYYY-MM-DD, if any has been recorded.
  latestPayout?: string
}

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// A page's lastmod is the last time its content could have changed: the build for every page, and for
// pages that show the payout also the day of the newest one, whichever is later.
export function lastModified (page: SitePage, builtAt: string, latestPayout?: string): string {
  const built = builtAt.slice(0, 10)
  if (page.changesWith !== 'payout' || !latestPayout) { return built }
  return latestPayout > built ? latestPayout : built
}

export function renderSitemap ({ siteUrl, pages, builtAt, latestPayout }: SitemapInput): string {
  const urls = pages.map(page => [
    '  <url>',
    `    <loc>${escapeXml(`${siteUrl}${page.path}`)}</loc>`,
    `    <lastmod>${lastModified(page, builtAt, latestPayout)}</lastmod>`,
    '  </url>'
  ].join('\n'))
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}
