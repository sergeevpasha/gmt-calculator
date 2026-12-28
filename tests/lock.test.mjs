import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import typescript from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as serverRenderer from 'vue/server-renderer'
import { loadModule } from './load-module.mjs'

const gomining = loadModule('data/gomining')
const { marketSnapshot } = gomining
const lock = loadModule('utils/lock')
const { combinedLevel, discountSaving, dropTime, earliestEnd, keepLevel, latestEnd, levelDrops, lockVotes, nextEnd, snapEnd, totalVotes, voteLevel, weekCeil, weeklyDecrease, weeklyVotes, WEEK_MS } = lock
const lockLocales = loadModule('data/locales/lock')
const { lockCopy, lockSources } = lockLocales
const routes = loadModule('data/locales/routes')
const { LOCK_PATHS, MAINTENANCE_PATHS, findLocalizedPage } = routes
const { localeFormats } = loadModule('data/locales/format')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const cache = loadModule('data/cache')
const maintenance = loadModule('utils/maintenance')
const { VIP_LEVELS } = maintenance

const LOCALES = ['en', 'de', 'es', 'pt', 'fr', 'it', 'pl']
const DAY = 86_400_000
const utc = text => Date.parse(`${text}T00:00:00Z`)
const close = (actual, expected, message, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) < tolerance, `${message}: ${actual} != ${expected}`)

// The worked example in the pull request, read at 13:00 UTC on December 28, 2026: lock 1 holds 10,000 GOMINING
// until Thursday, December 27, 2029, lock 2 holds 2,500 until Thursday, June 3, 2027, and the visitor wants to keep
// Platinum I (5,000 votes) until June 29, 2028 on a 100 TH miner at 15 W/TH.
const NOW = Date.parse('2026-12-28T13:00:00Z')
const A = { tokens: 10000, end: utc('2029-12-27') }
const B = { tokens: 2500, end: utc('2027-06-03') }
const UNTIL = utc('2028-06-29')
// An independent reading of GoMining's app: votes are tokens × days left ÷ 1461.
const votesAt = (time, locks = [A, B]) => locks.reduce((sum, { tokens, end }) => sum + tokens * Math.max(0, end - time) / DAY / 1461, 0)

test('lock ends are Thursdays at 00:00 UTC from the next one to 4 × 365 days, snapped like the app’s form', () => {
  assert.equal(new Date(0).getUTCDay(), 4)
  // A lock already held can end on the next Thursday; the app's form opens a new one at least 7 days ahead.
  assert.equal(nextEnd(NOW), utc('2026-12-31'))
  assert.equal(nextEnd(utc('2026-12-31')), utc('2027-01-07'))
  assert.equal(nextEnd(utc('2026-12-31') - 1), utc('2026-12-31'))
  assert.equal(earliestEnd(NOW), utc('2027-01-07'))
  assert.equal(latestEnd(NOW), utc('2030-12-26'))
  assert.ok(latestEnd(NOW) <= NOW + 4 * 365 * DAY)
  assert.ok(latestEnd(NOW) + WEEK_MS > NOW + 4 * 365 * DAY)
  for (const time of [nextEnd(NOW), earliestEnd(NOW), latestEnd(NOW), weekCeil(NOW + 100 * DAY)]) {
    assert.equal(new Date(time).getUTCDay(), 4)
    assert.equal(time % DAY, 0)
  }
  // Friday to Sunday move back to Thursday, Monday to Wednesday forward, as the app's form does.
  assert.equal(snapEnd(utc('2028-06-30'), NOW), utc('2028-06-29'))
  assert.equal(snapEnd(utc('2028-07-02'), NOW), utc('2028-06-29'))
  assert.equal(snapEnd(utc('2028-07-03'), NOW), utc('2028-07-06'))
  assert.equal(snapEnd(utc('2028-07-05') + 20 * 3600_000, NOW), utc('2028-07-06'))
  // The nearest Thursday past the latest end gives the one before; anything out of range is kept inside it.
  assert.equal(snapEnd(utc('2030-12-30'), NOW), utc('2030-12-26'))
  assert.equal(snapEnd(utc('2035-01-01'), NOW), utc('2030-12-26'))
  // A date near the next Thursday keeps it, with no 7-day minimum.
  assert.equal(snapEnd(utc('2026-12-29'), NOW), utc('2026-12-31'))
  assert.equal(snapEnd(utc('2026-12-31'), NOW), utc('2026-12-31'))
  assert.equal(snapEnd(utc('2027-01-01'), NOW), utc('2026-12-31'))
  // A date whose nearest Thursday is now or past is a lock that has ended, not moved forward.
  assert.equal(snapEnd(utc('2026-12-24'), NOW), null)
  assert.equal(snapEnd(utc('2026-12-27'), NOW), null)
  assert.equal(snapEnd(utc('2020-01-02'), NOW), null)
  assert.equal(snapEnd(utc('2026-12-31'), utc('2026-12-31')), null)
  assert.equal(snapEnd(utc('2027-01-01'), utc('2026-12-31') + 3600_000), null)
})

test('a lock ending next Thursday counts to that Thursday and its levels drop on the right day', () => {
  // GMT CEO's case: 10,000 GOMINING to Thursday, December 31, read at 14:00 UTC on December 28, has 16.54 votes.
  const short = { tokens: 10000, end: snapEnd(utc('2026-12-31'), NOW) }
  assert.equal(short.end, utc('2026-12-31'))
  const at14 = Date.parse('2026-12-28T14:00:00Z')
  close(lockVotes(short, at14), 10000 * (58 / 24) / 1461, 'votes at 14:00')
  assert.equal(Math.round(lockVotes(short, at14) * 100) / 100, 16.54)
  assert.equal(voteLevel(lockVotes(short, at14)), 0)
  assert.equal(levelDrops([short], at14).length, 0)

  // 100,000 GOMINING to the same Thursday give 168.26 votes at 13:00: Silver I, then Bronze II, then nothing.
  const big = { tokens: 100000, end: utc('2026-12-31') }
  close(totalVotes([big], NOW), votesAt(NOW, [big]), 'votes now')
  assert.equal(VIP_LEVELS[voteLevel(totalVotes([big], NOW))].name, 'Silver I')
  const drops = levelDrops([big], NOW)
  assert.deepEqual([...drops.map(drop => VIP_LEVELS[drop.level].name)], ['Silver I', 'Bronze II'])
  close(drops[0].at, big.end - 100 * 1461 / 100000 * DAY, 'Silver I drop')
  close(drops[1].at, big.end - 50 * 1461 / 100000 * DAY, 'Bronze II drop')
  assert.equal(new Date(drops[0].at).toISOString().slice(0, 10), '2026-12-29')
  assert.equal(new Date(drops[1].at).toISOString().slice(0, 10), '2026-12-30')
  assert.deepEqual([...weeklyVotes([big], NOW).map(row => row.time)], [utc('2026-12-31')])
})

test('votes fall in a straight line to zero at each lock’s end, 7/1461 of the tokens a week', () => {
  close(lockVotes(A, NOW), votesAt(NOW, [A]), 'lock 1 now')
  close(lockVotes(A, A.end - 1461 * DAY), 10000, 'a 1461-day lock gives its tokens in votes')
  assert.equal(lockVotes(A, A.end), 0)
  assert.equal(lockVotes(A, A.end + DAY), 0)
  close(totalVotes([A, B], NOW), votesAt(NOW), 'both locks now')
  close(totalVotes([A, B], NOW) - totalVotes([A, B], NOW + WEEK_MS), weeklyDecrease([A, B], NOW), 'one week')
  close(weeklyDecrease([A, B], NOW), 12500 * 7 / 1461, 'weekly decrease with both locks')
  close(weeklyDecrease([A, B], B.end), 10000 * 7 / 1461, 'weekly decrease after lock 2 ends')
  const weeks = weeklyVotes([A, B], NOW)
  assert.equal(weeks[0].time, utc('2026-12-31'))
  assert.equal(weeks.at(-1).time, A.end)
  assert.equal(weeks.at(-1).votes, 0)
  for (const row of weeks) { close(row.votes, votesAt(row.time), `week of ${new Date(row.time).toISOString()}`) }
})

test('VIP status is the highest of the vote level and the level from mining power or referrals', () => {
  assert.equal(voteLevel(0), 0)
  assert.equal(VIP_LEVELS[voteLevel(4999.99)].name, 'Gold II')
  assert.equal(VIP_LEVELS[voteLevel(5000)].name, 'Platinum I')
  assert.equal(combinedLevel(0, 5000), 7)
  assert.equal(combinedLevel(9, 5000), 9)
})

test('each level drops on the day the votes fall below its threshold', () => {
  const drops = levelDrops([A, B], NOW)
  assert.deepEqual([...drops.map(drop => VIP_LEVELS[drop.level].name)], ['Platinum I', 'Gold II', 'Gold I', 'Silver III', 'Silver II', 'Silver I', 'Bronze II'])
  for (const { level, at } of drops) {
    const threshold = VIP_LEVELS[level].votes
    close(votesAt(at), threshold, `${VIP_LEVELS[level].name} at its drop`, 1e-6)
    assert.ok(votesAt(at + 1000) < threshold)
    assert.ok(votesAt(at - 1000) > threshold)
  }
  // Lock 2 has ended before Platinum I drops, so lock 1 alone sets it: 730.5 days before its end, across 2028's leap day.
  assert.equal(drops[0].at, A.end - 730.5 * DAY)
  assert.equal(new Date(drops[0].at).toISOString(), '2027-12-27T12:00:00.000Z')
  // Votes that start below a threshold drop at once, none never drop below zero.
  assert.equal(dropTime([A, B], 20000, NOW), NOW)
  assert.equal(dropTime([A, B], 0, NOW), null)
  // A threshold crossed while both locks run, solved on the first stretch.
  const early = dropTime([A, B], 7000, NOW)
  close(votesAt(early), 7000, 'both locks running')
  assert.ok(early < B.end)
})

test('keeping a level until a date: add to the longest lock, open a new one or extend one', () => {
  const plan = keepLevel([A, B], 5000, UNTIL, NOW)
  close(plan.votes, 10000 * 546 / 1461, 'votes on June 29, 2028')
  close(plan.missing, 5000 - 10000 * 546 / 1461, 'votes short')
  assert.equal(plan.addTo.index, 0)
  close(plan.addTo.tokens, plan.missing * 1461 / 546, 'tokens added to lock 1')
  close(votesAt(UNTIL, [{ ...A, tokens: A.tokens + plan.addTo.tokens }]), 5000, 'lock 1 topped up')
  assert.equal(plan.newLock.end, utc('2030-12-26'))
  close(plan.newLock.tokens, plan.missing * 1461 / 910, 'tokens in a new lock to the latest end')
  // Lock 1 alone needs 730.5 days left on June 29, 2028, so its end moves to the next Thursday after.
  assert.equal(plan.extensions[0].end, utc('2030-07-04'))
  assert.ok(votesAt(UNTIL, [{ ...A, end: plan.extensions[0].end }]) >= 5000)
  assert.ok(votesAt(UNTIL, [{ ...A, end: plan.extensions[0].end - WEEK_MS }]) < 5000)
  // Lock 2 has to make up the whole shortfall: 1262.83 votes from 2,500 GOMINING is 738 days after June 29, 2028.
  assert.equal(plan.extensions[1].end, weekCeil(UNTIL + plan.missing * 1461 / 2500 * DAY))
  assert.ok(votesAt(UNTIL, [A, { ...B, end: plan.extensions[1].end }]) >= 5000)

  // Nothing to add when the votes already reach the level, and no extension past 4 years from today.
  assert.equal(keepLevel([A, B], 2000, UNTIL, NOW).missing, 0)
  const far = keepLevel([A], 9000, UNTIL, NOW)
  assert.equal(far.extensions[0].end, null)
  // A lock already at the latest end leaves no better new lock to suggest.
  assert.equal(keepLevel([{ tokens: 1000, end: latestEnd(NOW) }], 5000, UNTIL, NOW).newLock, null)
})

test('a level’s discount saving uses the maintenance calculator’s rates', () => {
  const rates = { kwhPriceUsd: marketSnapshot.kwhPriceUsd, serviceUsdPerThDay: marketSnapshot.serviceUsdPerThDay }
  const saving = discountSaving(rates, 100, 15, 2.1)
  const perThDay = (rates.kwhPriceUsd * 24 * 15 / 1000 + rates.serviceUsdPerThDay) * 0.021
  close(saving.perThDay, perThDay, 'per TH per day', 1e-12)
  close(saving.perDay, perThDay * 100, 'per day', 1e-9)
  close(saving.perMonth, perThDay * 3000, 'per 30 days', 1e-9)
})

test('the lock calculator has its own address in every language, in the footer and sitemap but not the header', () => {
  for (const [locale, path] of Object.entries(LOCK_PATHS)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(page.canonicalPath, path)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    assert.equal(navigationPages(locale).length, 10)
    assert.ok(!navigationPages(locale).some(entry => entry.basePath === LOCK_PATHS.en))
    const footer = navigationPages(locale, { footer: true }).find(entry => entry.basePath === LOCK_PATHS.en)
    assert.equal(footer.path, path)
    assert.equal(footer.language, locale)
  }
  for (const locale of ['de', 'es', 'pt', 'fr', 'it', 'pl']) {
    const labels = loadModule(`data/locales/${locale}`).default.navigation.labels
    assert.ok(labels[LOCK_PATHS.en], `${locale} footer label`)
  }
})

test('every language has the same copy, its own title and description, and GoMining sources', () => {
  const shape = value => typeof value === 'function'
    ? 'function'
    : Array.isArray(value) ? value.map(shape) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)])) : typeof value
  const titles = new Set()
  const descriptions = new Set()
  for (const locale of LOCALES) {
    const copy = lockCopy[locale]
    assert.deepEqual(shape(copy), shape(lockCopy.en), locale)
    assert.ok(copy.title.length <= 70, `${locale} title is ${copy.title.length} characters`)
    assert.ok(copy.description.length >= 120 && copy.description.length <= 180, `${locale} description is ${copy.description.length} characters`)
    titles.add(copy.title)
    descriptions.add(copy.description)
    for (const [key, args] of Object.entries({ lockLabel: ['3'], endsAt: ['DATE'], endRange: ['FIRST', 'LAST'], removeLock: ['3'], keepHint: ['LAST'], fromVotes: ['Gold I'], lastEnd: ['DATE'], keepTitle: ['Gold I', 'DATE'], votesOn: ['DATE', '123', 'Gold I'], missing: ['45'], addTo: ['67', '2', 'DATE'], newLock: ['89', 'DATE'], extend: ['2', 'DATE', '27'], cannotExtend: ['2'], saving: ['Gold I'], savingHint: ['1.5%', 'DATE'], noSaving: ['Silver I'], sourcesTitle: ['DATE'] })) {
      const result = copy[key](...args)
      for (const arg of args) { assert.ok(result.includes(arg), `${locale}.${key} keeps ${arg}`) }
    }
    for (const [key, args] of Object.entries({ until: ['FIRST', 'LAST'], ended: ['FIRST'] })) {
      const result = copy.errors[key](...args)
      for (const arg of args) { assert.ok(result.includes(arg), `${locale}.errors.${key} keeps ${arg}`) }
    }
    const sources = lockSources(locale)
    assert.equal(sources.length, 9)
    for (const source of sources) { assert.match(source.url, /^https:\/\/(docs\.gomining\.com|gomining\.com|api\.gomining\.com|edge-media\.gomining\.com|repo\.sourcify\.dev|etherscan\.io)\//) }
    assert.ok(maintenance && loadModule('data/locales/maintenance').maintenanceCopy[locale].lockCalculator, `${locale} maintenance link`)
  }
  assert.equal(titles.size, 7)
  assert.equal(descriptions.size, 7)
  assert.equal(lockSources('pl')[0].url, 'https://docs.gomining.com/en/product/gomining-token/tokenomics/vegomining-and-locks')
  assert.equal(lockSources('pt')[0].url, 'https://docs.gomining.com/pt-BR/product/gomining-token/tokenomics/vegomining-and-locks')
  assert.equal(lockSources('pl')[2].url, 'https://gomining.com/vip')
})

async function renderLockPage (locale, query, market) {
  const filename = 'lock-calculator.vue'
  const source = readFileSync(new URL(`../pages/${filename}`, import.meta.url), 'utf8')
  const { descriptor } = parse(source, { filename })
  const { content } = compileScript(descriptor, { id: 'lock', inlineTemplate: true, templateOptions: { ssr: true } })
  const { outputText } = typescript.transpileModule(content.replace('import.meta.server', 'true'), {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 }
  })
  const imports = {
    vue,
    'vue/server-renderer': serverRenderer,
    '~/data/cache': cache,
    '~/data/gomining': gomining,
    '~/data/locales/lock': lockLocales,
    '~/data/locales/routes': routes,
    '~/utils/lock': lock,
    '~/utils/maintenance': maintenance,
    '~/data/locales/protection': loadModule('data/locales/protection'),
    '~/utils/rewardProtection': loadModule('utils/rewardProtection')
  }
  const exports = {}
  const headers = {}
  runInNewContext(outputText, {
    exports,
    require: name => imports[name],
    computed: vue.computed,
    ref: vue.ref,
    useSiteLocale: () => ({ locale: vue.computed(() => locale), formats: vue.computed(() => localeFormats(locale)) }),
    usePageMeta () {},
    useRoute: () => ({ query }),
    useState: (key, init) => {
      assert.equal(key, 'lock-now')
      assert.equal(typeof init(), 'number')
      return vue.ref(NOW)
    },
    async useFetch (url, options) {
      assert.equal(url, '/api/market')
      assert.equal(options.query.for, 'page')
      return { data: vue.shallowRef(market && Object.fromEntries(options.pick.map(key => [key, market[key]]))) }
    },
    useRequestEvent: () => ({ node: { res: { setHeader: (name, value) => { headers[name] = value } } } })
  })
  const app = vue.createSSRApp(exports.default)
  app.component('BaseInput', { props: ['id', 'modelValue'], template: '<input :id="id" :value="modelValue">' })
  app.component('BaseSelect', { props: ['id', 'modelValue', 'options'], template: '<select :id="id"><option v-for="option in options" :key="option.value" :selected="option.value === modelValue">{{ option.label }}</option></select>' })
  app.component('RewardProtectionNote', { template: '<aside data-reward-protection><slot /></aside>' })
  return { html: await serverRenderer.renderToString(app), headers }
}

const text = html => html.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replace(/[ \t\r\n]+/g, ' ').trim()
const tableRows = (html, index) => [...[...html.matchAll(/<table\b.*?<\/table>/gs)][index][0].matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)]
  .map(([, cells]) => [...cells.matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)].map(([, cell]) => text(cell)))

test('the server-rendered page shows the worked example in every language', async () => {
  const market = { ...marketSnapshot, source: 'live' }
  const query = { locks: '10000:2029-12-27,2500:2027-06-03', keep: '7', until: '2028-06-29', power: '100', efficiency: '15' }
  const plan = keepLevel([A, B], 5000, UNTIL, NOW)
  const saving = discountSaving(market, 100, 15, 2.1)
  for (const locale of LOCALES) {
    const copy = lockCopy[locale]
    const { number, money, date, percent } = localeFormats(locale)
    const votes = value => number(value, 2, 2)
    const day = time => date(new Date(time).toISOString())
    const { html, headers } = await renderLockPage(locale, query, market)
    assert.equal(headers['Cache-Control'], 'public, max-age=0, s-maxage=600')
    const page = text(html)

    assert.ok(page.includes(`${copy.votesNow} ${votes(votesAt(NOW))}`), `${locale} votes now`)
    assert.ok(page.includes(votes(12500 * 7 / 1461)), `${locale} weekly decrease`)
    assert.ok(page.includes(copy.fromVotes('Platinum I')), `${locale} level from votes`)
    assert.ok(page.includes(percent(0.021, 1)), `${locale} discount`)

    const [dropHead, ...dropRows] = tableRows(html, 0)
    assert.deepEqual(dropHead, [copy.levelColumn, copy.thresholdColumn, copy.dropColumn, copy.afterColumn])
    assert.deepEqual(dropRows.map(row => row[0]), ['Platinum I', 'Gold II', 'Gold I', 'Silver III', 'Silver II', 'Silver I', 'Bronze II'])
    assert.deepEqual(dropRows[0], ['Platinum I', number(5000, 0), day(utc('2027-12-27')), 'Gold II'], locale)
    assert.equal(dropRows[1][2], day(A.end - 292.2 * DAY), `${locale} Gold II`)
    assert.ok(page.includes(copy.lastEnd(day(A.end))), `${locale} last end`)

    assert.ok(page.includes(copy.keepTitle('Platinum I', day(UNTIL))), `${locale} keep title`)
    assert.ok(page.includes(copy.votesOn(day(UNTIL), votes(plan.votes), 'Gold II')), `${locale} votes on the date`)
    assert.ok(page.includes(copy.missing(votes(plan.missing))), `${locale} votes short`)
    const up = value => number(Math.ceil(value * 100 - 1e-6) / 100)
    assert.ok(page.includes(copy.addTo(up(plan.addTo.tokens), number(1, 0), day(A.end))), `${locale} add to lock 1`)
    assert.ok(page.includes(copy.newLock(up(plan.newLock.tokens), day(utc('2030-12-26')))), `${locale} new lock`)
    assert.ok(page.includes(copy.extend(number(1, 0), day(utc('2030-07-04')), number(27, 0))), `${locale} extend lock 1`)
    assert.ok(page.includes(copy.extend(number(2, 0), day(plan.extensions[1].end), number((plan.extensions[1].end - B.end) / WEEK_MS, 0))), `${locale} extend lock 2`)
    assert.ok(page.includes(money(saving.perDay)), `${locale} saving per day`)
    assert.ok(page.includes(money(saving.perMonth)), `${locale} saving per month`)
    assert.ok(html.includes(`href="${MAINTENANCE_PATHS[locale]}"`), `${locale} maintenance link`)

    const [, ...weeks] = tableRows(html, 1)
    assert.equal(weeks.length, weeklyVotes([A, B], NOW).length)
    assert.deepEqual(weeks[0].slice(0, 2), [day(utc('2026-12-31')), votes(votesAt(utc('2026-12-31')))], locale)

    // The visitor's figures and GoMining's rules are labeled, and every source is linked.
    assert.ok(page.includes(copy.yours), `${locale} visitor label`)
    assert.ok(page.includes(copy.goMining), `${locale} GoMining label`)
    assert.ok(page.includes(copy.formula[0]), `${locale} method`)
    for (const source of lockSources(locale)) { assert.ok(html.includes(`href="${source.url}"`), `${locale} ${source.label}`) }
    assert.ok(html.includes('id="lock-end-0"') && html.includes('value="2029-12-27"'), `${locale} end date`)
    assert.ok(html.includes('min="2026-12-31"') && html.includes('max="2030-12-26"'), `${locale} allowed ends`)
    assert.ok(page.includes(copy.endRange(day(utc('2026-12-31')), day(utc('2030-12-26')))), `${locale} end range`)
  }
})

test('with no link the page opens on a 4-year lock, and bad input says what to fix', async () => {
  const blank = await renderLockPage('en', {}, { ...marketSnapshot, source: 'snapshot' })
  assert.equal(blank.headers['Cache-Control'], cache.SHORT_CDN_CACHE_CONTROL)
  const page = text(blank.html)
  const defaultLock = { tokens: 10000, end: utc('2030-12-26') }
  assert.ok(page.includes(`${lockCopy.en.votesNow} ${localeFormats('en').number(votesAt(NOW, [defaultLock]), 2, 2)}`))
  assert.ok(page.includes(lockCopy.en.keepTitle('Platinum I', localeFormats('en').date('2027-12-28T00:00:00Z'))))

  const bad = text((await renderLockPage('de', { locks: '0:2028-01-06' }, marketSnapshot)).html)
  assert.ok(bad.includes(lockCopy.de.errors.tokens))
  const late = text((await renderLockPage('en', { until: '2031-06-01' }, marketSnapshot)).html)
  assert.ok(late.includes(lockCopy.en.errors.until('Dec 29, 2026', 'Dec 26, 2030')))
  // A date that isn't a Thursday shows the end GoMining would give it.
  const snapped = text((await renderLockPage('en', { locks: '1000:2028-07-03' }, marketSnapshot)).html)
  assert.ok(snapped.includes(lockCopy.en.endsAt('Thu, Jul 6, 2028')))
  // A lock ending next Thursday keeps that end and its own votes.
  const next = await renderLockPage('en', { locks: '10000:2026-12-31' }, marketSnapshot)
  const nextPage = text(next.html)
  assert.ok(nextPage.includes(lockCopy.en.endsAt('Thu, Dec 31, 2026')))
  assert.ok(nextPage.includes(`${lockCopy.en.votesNow} ${localeFormats('en').number(votesAt(NOW, [{ tokens: 10000, end: utc('2026-12-31') }]), 2, 2)}`))
  assert.ok(!nextPage.includes(lockCopy.en.errors.ended('Dec 31, 2026')))
  // A date whose nearest Thursday has passed is an ended lock, an error in every language, with no results.
  for (const locale of LOCALES) {
    const ended = text((await renderLockPage(locale, { locks: '1000:2026-12-24' }, marketSnapshot)).html)
    const first = localeFormats(locale).date('2026-12-31T00:00:00Z')
    assert.ok(ended.includes(lockCopy[locale].errors.ended(first)), `${locale} ended`)
    assert.ok(!ended.includes(lockCopy[locale].votesNow), `${locale} no votes for an ended lock`)
  }
})
