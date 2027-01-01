// The AWS scheduled worker makes this internal request with a fresh process-local token.
// The public Lambda has no token, no write permission and no external route to the job.
export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (!secret || getHeader(event, 'authorization') !== `Bearer ${secret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')

  const snapshot = await readGoMining()
  const market = await storeGoMining(snapshot)
  await recordMarketPrices(market)
  // Only once the reading is stored: tell IndexNow which pages changed. It never throws, so a slow
  // or failed submission cannot fail the run or change what it stored.
  const indexNow = await notifyIndexNow()

  return {
    stored: true,
    fetchedAt: snapshot.fetchedAt,
    payoutDate: market.incomeDate,
    presets: snapshot.presets.length,
    aiPresets: snapshot.aiPresets?.length ?? 0,
    btcPriceUsd: market.btcPriceUsd,
    indexNow
  }
})
