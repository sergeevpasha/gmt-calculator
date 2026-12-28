import type { SitemapEntry } from './sitemap'
import { SITE_URL } from '~/data/site'

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
const SUBMIT_TIMEOUT = 5000
// What IndexNow last accepted: each address with the modifiedAt it was sent with. Kept beside the
// readings in the `market` store, under a key of its own that nothing else reads or writes.
const SUBMITTED_KEY = 'indexnow:submitted'

type Submitted = Record<string, string>

export type IndexNowResult =
  | { outcome: 'submitted', status: number, sent: number, error?: string }
  | { outcome: 'nothing-new', sent: 0 }
  | { outcome: 'skipped', reason: string }
  | { outcome: 'rejected', status: number, sent: number, error: string }
  | { outcome: 'failed', sent: number, error: string }

interface SubmittedStore {
  getItem (key: string): Promise<Submitted | null>
  setItem (key: string, value: Submitted): Promise<void>
}

export interface IndexNowOptions {
  production: boolean
  key: string
  readEntries: () => Promise<SitemapEntry[]>
  store: SubmittedStore
  fetch: typeof fetch
  log: Pick<Console, 'info' | 'error'>
  timeout?: number
}

// An address goes out when IndexNow has never accepted it, which covers the first run and a page a
// deploy added, or when it changed after the time it was last accepted with. Comparing each address
// with its own accepted time rather than with the last run also catches a payout GoMining publishes
// late, dated before that run.
export function changedAddresses (entries: SitemapEntry[], submitted: Submitted | null): string[] {
  return entries.filter(({ url, modifiedAt }) => !submitted?.[url] || modifiedAt > submitted[url]).map(({ url }) => url)
}

export function indexNowBody (key: string, urlList: string[]) {
  return { host: new URL(SITE_URL).host, key, keyLocation: `${SITE_URL}/${key}.txt`, urlList }
}

const describe = (error: unknown) => error instanceof Error ? `${error.name}: ${error.message}` : String(error)

function logLine (result: IndexNowResult): string {
  switch (result.outcome) {
    case 'submitted': return `IndexNow submitted: HTTP ${result.status}, ${result.sent} addresses${result.error ? `, but ${result.error}` : ''}`
    case 'nothing-new': return 'IndexNow nothing new: 0 addresses sent'
    case 'skipped': return `IndexNow skipped: ${result.reason}`
    case 'rejected': return `IndexNow rejected: HTTP ${result.status}, ${result.sent} addresses not accepted: ${result.error}`
    case 'failed': return `IndexNow failed: ${result.sent} addresses not sent: ${result.error}`
  }
}

async function send (options: IndexNowOptions): Promise<IndexNowResult> {
  if (!options.production) { return { outcome: 'skipped', reason: 'not the production deployment' } }
  if (!options.key) { return { outcome: 'skipped', reason: 'no key file in public/' } }

  const entries = await options.readEntries()
  const urlList = changedAddresses(entries, await options.store.getItem(SUBMITTED_KEY))
  if (!urlList.length) { return { outcome: 'nothing-new', sent: 0 } }

  let response: Response
  let answer: string
  try {
    response = await options.fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(indexNowBody(options.key, urlList)),
      signal: AbortSignal.timeout(options.timeout ?? SUBMIT_TIMEOUT)
    })
    answer = await response.text()
  } catch (error) {
    return { outcome: 'failed', sent: urlList.length, error: describe(error) }
  }

  // 200 means received, 202 received with the key still to be checked. Anything else records nothing,
  // so the same addresses go out again with the next run.
  if (response.status !== 200 && response.status !== 202) {
    return { outcome: 'rejected', status: response.status, sent: urlList.length, error: answer.slice(0, 200) || response.statusText }
  }
  try {
    await options.store.setItem(SUBMITTED_KEY, Object.fromEntries(entries.map(({ url, modifiedAt }) => [url, modifiedAt])))
    return { outcome: 'submitted', status: response.status, sent: urlList.length }
  } catch (error) {
    return { outcome: 'submitted', status: response.status, sent: urlList.length, error: `not recorded, so they go out again next run: ${describe(error)}` }
  }
}

// Never throws and logs one line, so a failed submission never fails the run that stored the reading.
export async function submitToIndexNow (options: IndexNowOptions): Promise<IndexNowResult> {
  let result: IndexNowResult
  try {
    result = await send(options)
  } catch (error) {
    result = { outcome: 'failed', sent: 0, error: describe(error) }
  }
  const ok = result.outcome !== 'rejected' && result.outcome !== 'failed' && !('error' in result && result.error)
  options.log[ok ? 'info' : 'error'](logLine(result))
  return result
}

// The daily cron's submission. Only production sends: Vercel sets VERCEL_ENV to 'production' there
// and to 'preview' on previews, and local runs and tests leave it unset.
export function notifyIndexNow (): Promise<IndexNowResult> {
  return submitToIndexNow({
    production: process.env.VERCEL_ENV === 'production',
    key: useRuntimeConfig().indexNowKey,
    readEntries: async () => sitemapEntries(await readSitemapInput()),
    store: useStorage<Submitted>('market'),
    fetch: globalThis.fetch,
    log: console
  })
}
