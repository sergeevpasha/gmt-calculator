import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// IndexNow proves a site's ownership with a text file at its root named after the key and holding
// it, here public/<key>.txt. Read at build time from that file, so the key exists once in the
// repository and replacing the file is all it takes to change it. Returns '' when there is none,
// and the daily cron then skips the submission.
export function findIndexNowKey (publicDir: string): string {
  for (const name of readdirSync(publicDir)) {
    const key = /^([A-Za-z0-9-]{8,128})\.txt$/.exec(name)?.[1]
    if (key && readFileSync(join(publicDir, name), 'utf8').trim() === key) { return key }
  }
  return ''
}
