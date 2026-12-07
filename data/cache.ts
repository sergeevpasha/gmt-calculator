// How long Vercel's CDN keeps a response built from the stored payout series. The series changes once a
// day, when the cron records GoMining's payout around 04:00 UTC, so an hour of freshness costs little:
// crawlers and visitors get the cached copy, the store is read at most about once an hour per URL, and a
// new payout shows within an hour of being recorded. Browsers keep nothing (max-age=0) and always ask the
// CDN, so a reload never shows a copy older than the CDN's.
export const CDN_CACHE_CONTROL = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
// For a response built while the series was empty or unreadable: retried within minutes, not an hour.
export const SHORT_CDN_CACHE_CONTROL = 'public, max-age=0, s-maxage=60'
