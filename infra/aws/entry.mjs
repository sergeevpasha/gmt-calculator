// Lambda Node 24 supplies AWS SDK v3. Install the storage driver before Nitro loads its plugins.
import { randomUUID } from 'node:crypto'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const client = new S3Client({ maxAttempts: 3 })
const Bucket = process.env.MARKET_BUCKET
if (!Bucket) { throw new Error('Missing market bucket') }
const worker = process.env.MARKET_WORKER === 'true'
const prefix = process.env.MARKET_PREFIX
if (prefix !== 'market' && prefix !== 'probe') { throw new Error('Unexpected market prefix') }
function key (name) {
  if (!/^(?:snapshot|series|price-history|history:\d{4}-\d{2}-\d{2}|indexnow:submitted)$/.test(name)) {
    throw new Error('Unknown market key')
  }
  return prefix + '/' + name.replace(':', '/') + '.json'
}

globalThis.marketStorage = {
  name: 's3-market',
  async getItem (name) {
    try {
      const result = await client.send(new GetObjectCommand({ Bucket, Key: key(name) }))
      return await result.Body.transformToString()
    } catch (e) {
      if (e.name === 'NoSuchKey') { return null }
      throw e
    }
  },
  async setItem (name, value) {
    if (!worker) { throw new Error('Read-only market') }
    await client.send(new PutObjectCommand({
      Bucket, Key: key(name), Body: value, ContentType: 'application/json'
    }))
  }
}

// The web function has no bearer token and the worker has no URL.
if (worker) { process.env.CRON_SECRET = randomUUID() }
const { handler: render } = await import('./index.mjs')

export async function handler (event, context) {
  if (worker) {
    if (event.task !== 'daily-market') { throw new Error('Unexpected event') }
    const response = await render({
      rawPath: '/api/cron/refresh-market',
      headers: { host: 'gmt.guru', authorization: 'Bearer ' + process.env.CRON_SECRET },
      requestContext: { http: { method: 'GET' } }
    }, context)
    if (response.statusCode !== 200) { throw new Error('Market refresh failed: ' + response.statusCode) }
    const result = JSON.parse(response.body)
    if (!result.stored) { throw new Error('Snapshot missing') }
    console.info('market refresh', result.fetchedAt, result.payoutDate, result.indexNow?.outcome)
    return result
  }
  if (!['GET', 'HEAD'].includes(event.requestContext?.http?.method) ||
      !event.rawPath || event.rawPath.toLowerCase().startsWith('/api/cron')) {
    return { statusCode: 404, body: 'Not found' }
  }
  // Only public content is served. Never pass AWS signatures, viewer cookies or proxy overrides to SSR.
  const request = {
    rawPath: event.rawPath, requestContext: event.requestContext,
    queryStringParameters: event.queryStringParameters,
    headers: { host: 'gmt.guru', 'x-forwarded-proto': 'https' }
  }
  return render(request, context)
}
