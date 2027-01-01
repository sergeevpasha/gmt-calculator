import type { Driver } from 'unstorage'

// The Lambda adapter supplies an S3 driver before Nitro starts. Local dev uses Nitro memory.
export default defineNitroPlugin(() => {
  const { marketStorage } = globalThis as typeof globalThis & { marketStorage?: Driver }
  if (marketStorage) { useStorage().mount('market', marketStorage) }
})
