import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { addedDecimals, breakevenBtcPrice, breakevenEfficiency, breakevenPayout, distinctDecimals, maintenancePerTh, missingRecords, protectionHistory, smallAmountDecimals, upgradeTarget } = loadModule('utils/rewardProtection')
const { checkedDay, protectionCheck } = loadModule('utils/protectionCheck')
const { REWARD_PROTECTION_PATHS, findLocalizedPage } = loadModule('data/locales/routes')
const { navigationPages, SITEMAP_PAGES } = loadModule('data/pages')
const { rewardProtectionCopy, rewardProtectionSources } = loadModule('data/locales/reward-protection')
const { protectionCopy } = loadModule('data/locales/protection')

// The payouts gmt.guru recorded from November 4 to December 28, 2026, as /api/market/history served them on
// December 28: nothing is recorded from November 7 to December 7. Every record has $0.05 per kWh and a $0.0089
// service fee per TH.
const RECORDS = [
  ['2026-11-04', 0.03267060596170362, 42.47, 76918.3403633],
  ['2026-11-05', 0.03419007680481207, 42.45, 80545.41419431],
  ['2026-11-06', 0.03252628389212148, 42.62, 76313.84152725],
  ['2026-12-08', 0.020455242112700788, 43.58, 46933.53644072],
  ['2026-12-09', 0.020601211531254004, 43.48, 47382.57807672],
  ['2026-12-10', 0.021681226824563228, 43.57, 49766.6259152],
  ['2026-12-11', 0.020571250730804166, 43.47, 47326.46942153],
  ['2026-12-12', 0.020680830154309583, 43.67, 47357.15749899],
  ['2026-12-13', 0.021888338476486063, 45.84, 47745.50231507],
  ['2026-12-14', 0.022263746747493315, 46.7, 47676.78369766],
  ['2026-12-15', 0.021335860124520073, 46.8, 45591.81371513],
  ['2026-12-16', 0.02081480018202491, 46.86, 44416.43682125],
  ['2026-12-17', 0.0209738702288356, 46.87, 44751.73002839],
  ['2026-12-18', 0.02123693171781426, 46.91, 45267.67387202],
  ['2026-12-19', 0.021727254560126634, 46.94, 46286.29802826],
  ['2026-12-20', 0.02196657893407241, 46.76, 46979.21507389],
  ['2026-12-21', 0.021435291901929727, 46.73, 45874.0215767],
  ['2026-12-22', 0.021007377926545112, 46.83, 44855.20137559],
  ['2026-12-23', 0.02220846888615014, 46.86, 47397.67912505],
  ['2026-12-24', 0.022064649304495552, 46.86, 47086.02631229],
  ['2026-12-25', 0.023212822330005326, 46.9, 49497.22758084],
  ['2026-12-26', 0.023302768851597294, 46.77, 49826.66190812],
  ['2026-12-27', 0.022980546205080936, 46.71, 49201.21568663],
  ['2026-12-28', 0.02416783710390476, 49.08, 49237.55765366]
].map(([date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd]) => ({ date, rewardUsdPerThDay, rewardSatPerThDay, btcPriceUsd, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089 }))
const DECEMBER_28 = RECORDS.at(-1)
// GoMining's upgrade targets, 19 W/TH down to 12 W/TH, as /api/market served them on December 28.
const market = {
  ...marketSnapshot,
  ...DECEMBER_28,
  incomeDate: '2026-12-28T01:57:44.902Z',
  efficiencyUpgradeSteps: [12, 13, 14, 15, 16, 17, 18, 19].map(toLevel => ({ toLevel, priceUsd: toLevel < 15 ? 2.667 : 1.1 }))
}
const close = (actual, expected, digits) => assert.equal(Number(actual.toFixed(digits)), expected, `${actual} ≈ ${expected}`)
const dates = rows => [...rows].map(row => row.kind === 'record' ? row.entry.date : `${row.start}…${row.end}`)

test('the three breakeven figures at the December 28 record', () => {
  const sat = DECEMBER_28.rewardSatPerThDay
  const rate = DECEMBER_28.btcPriceUsd
  const rewardPerTh = sat / 1e8 * rate
  const cases = [
    // 100 TH at 20 W/TH with no discount: $0.0329 maintenance per TH.
    { efficiency: 20, discount: 0, maintenance: 0.0329, btc: 67033.41, payout: 66.82, watts: 12.72 },
    // 48 TH at 15 W/TH with 10% off, the homepage's link example.
    { efficiency: 15, discount: 10, maintenance: 0.02421, btc: 49327.63, payout: 49.17, watts: 14.96 },
    // 100 TH at 12 W/TH with 20% off, which earns: protection would start beyond these.
    { efficiency: 12, discount: 20, maintenance: 0.01864, btc: 37978.81, payout: 37.86, watts: 17.76 }
  ]
  for (const { efficiency, discount, maintenance, btc, payout, watts } of cases) {
    const perTh = maintenancePerTh({ kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089, efficiency, discount })
    close(perTh, maintenance, 6)
    close(breakevenBtcPrice(perTh, sat), btc, 2)
    close(breakevenPayout(perTh, rate), payout, 2)
    close(breakevenEfficiency({ rewardUsdPerTh: rewardPerTh, kwhPriceUsd: 0.05, serviceUsdPerThDay: 0.0089, discount }), watts, 2)
  }
  // No payout and no BTC rate leave no breakeven to reach.
  assert.equal(breakevenBtcPrice(0.0329, 0), Infinity)
  assert.equal(breakevenPayout(0.0329, 0), Infinity)
})

test('the upgrade named is the highest target below the breakeven, or none when no target clears it', () => {
  const targets = [12, 13, 14, 15, 16, 17, 18, 19]
  assert.equal(upgradeTarget(targets, 12.72, 20), 12)
  assert.equal(upgradeTarget(targets, 14.96, 15), 14)
  assert.equal(upgradeTarget(targets, 17.76, 20), 17)
  // A breakeven of exactly 14 W/TH needs 13: at 14 the reward only equals maintenance.
  assert.equal(upgradeTarget(targets, 14, 20), 13)
  // Only targets below the miner's own efficiency are upgrades.
  assert.equal(upgradeTarget(targets, 18.5, 16), 15)
  // Below GoMining's best target, or with even the service fee above the reward, no upgrade clears it.
  assert.equal(upgradeTarget(targets, 11.4, 20), null)
  assert.equal(upgradeTarget(targets, -3, 20), null)
  assert.equal(upgradeTarget([], 12.72, 20), null)
})

test('a protected miner at the December 28 record: 100 TH at 20 W/TH with no discount', () => {
  const check = protectionCheck(RECORDS, { power: 100, efficiency: 20, discount: 0 }, market)
  const { latest } = check
  assert.equal(latest.date, '2026-12-28')
  assert.equal(latest.protected, true)
  close(latest.rewardUsd, 2.41658, 5)
  close(latest.maintenanceUsd, 3.29, 5)
  close(latest.shortfallUsd, 0.87342, 5)
  assert.equal(Math.round(latest.shortfallSat), 1774)
  assert.equal(latest.receivedUsd, 0)
  assert.equal(latest.receivedSat, 0)
  assert.equal(latest.rewardSat, 4908)
  close(check.breakeven.btcPrice, 67033.41, 2)
  close(check.breakeven.payout, 66.82, 2)
  close(check.breakeven.efficiency, 12.72, 2)
  assert.equal(check.target, 12)
  assert.equal(check.bestTarget, 12)
  const { history } = check
  assert.equal(history.recordCount, 14)
  assert.equal(history.protectedCount, 14)
  assert.equal(history.lastEarned.date, '2026-11-05')
  assert.equal(history.protectedSince.date, '2026-11-06')
  assert.deepEqual(history.missingSinceEarned.map(gap => ({ ...gap })), [{ start: '2026-11-07', end: '2026-12-07' }])
  // The last 14 records, December 15 to 28, are consecutive, so the list names no missing record.
  assert.deepEqual(dates(history.rows), RECORDS.slice(-14).map(point => point.date).reverse())
})

test('the homepage’s link example at the December 28 record: 48 TH at 15 W/TH with 10% off', () => {
  const check = protectionCheck(RECORDS, { power: 48, efficiency: 15, discount: 10 }, market)
  const { latest } = check
  assert.equal(latest.protected, true)
  close(latest.rewardUsd, 1.15996, 5)
  close(latest.maintenanceUsd, 1.16208, 5)
  close(latest.shortfallUsd, 0.00212, 5)
  close(latest.shortfallSat, 4.3, 1)
  close(check.breakeven.btcPrice, 49327.63, 2)
  assert.equal(Math.round(check.breakeven.btcPrice - DECEMBER_28.btcPriceUsd), 90)
  close(check.breakeven.payout, 49.17, 2)
  close(check.breakeven.efficiency, 14.96, 2)
  assert.equal(check.target, 14)
  assert.equal(check.history.protectedCount, 14)
  assert.equal(check.history.lastEarned.date, '2026-11-06')
  assert.equal(check.history.protectedSince.date, '2026-12-08')
  assert.deepEqual(check.history.missingSinceEarned.map(gap => ({ ...gap })), [{ start: '2026-11-07', end: '2026-12-07' }])
})

test('a miner that earns at the December 28 record: 100 TH at 12 W/TH with 20% off', () => {
  const check = protectionCheck(RECORDS, { power: 100, efficiency: 12, discount: 20 }, market)
  const { latest } = check
  assert.equal(latest.protected, false)
  close(latest.receivedUsd, 0.55258, 5)
  assert.equal(Math.round(latest.receivedSat), 1122)
  assert.equal(latest.shortfallUsd, 0)
  close(check.breakeven.btcPrice, 37978.81, 2)
  close(check.breakeven.payout, 37.86, 2)
  close(check.breakeven.efficiency, 17.76, 2)
  assert.equal(check.history.protectedCount, 0)
  assert.equal(check.history.lastEarned.date, '2026-12-28')
  assert.equal(check.history.protectedSince, undefined)
})

test('the 14-record list names a run of missing records between the records around it', () => {
  // The 14 records up to December 14 reach back across November 7 to December 7.
  const upToDecember14 = RECORDS.slice(0, RECORDS.findIndex(point => point.date === '2026-12-14') + 1)
  const check = protectionCheck(upToDecember14, { power: 100, efficiency: 20, discount: 0 }, market)
  assert.equal(check.history.recordCount, 10)
  assert.deepEqual(dates(check.history.rows), [
    '2026-12-14', '2026-12-13', '2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09', '2026-12-08',
    '2026-11-07…2026-12-07',
    '2026-11-06', '2026-11-05', '2026-11-04'
  ])
  // A single missing record is named too.
  const withoutDecember20 = RECORDS.filter(point => point.date !== '2026-12-20')
  const rows = protectionCheck(withoutDecember20, { power: 100, efficiency: 20, discount: 0 }, market).history.rows
  assert.deepEqual(dates(rows).slice(0, 10), ['2026-12-28', '2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21', '2026-12-20…2026-12-20', '2026-12-19'])
  assert.equal(rows.filter(row => row.kind === 'record').length, 14)
  assert.deepEqual({ ...missingRecords('2026-11-06', '2026-12-08') }, { start: '2026-11-07', end: '2026-12-07' })
  assert.equal(missingRecords('2026-12-27', '2026-12-28'), undefined)
})

test('a miner that never earned is protected since the first record, and gaps after it are named', () => {
  const entries = [
    { date: '2026-12-01', margin: -1 },
    { date: '2026-12-02', margin: -1 },
    { date: '2026-12-05', margin: -0.5 }
  ]
  const history = protectionHistory(entries, 14)
  assert.equal(history.lastEarned, undefined)
  assert.equal(history.protectedSince.date, '2026-12-01')
  assert.deepEqual(history.missingSinceEarned.map(gap => ({ ...gap })), [{ start: '2026-12-03', end: '2026-12-04' }])
  // A record whose maintenance equals the reward receives nothing but isn't protected.
  const even = protectionHistory([{ date: '2026-12-01', margin: 0.2 }, { date: '2026-12-02', margin: 0 }], 14)
  assert.equal(even.lastEarned.date, '2026-12-01')
  assert.equal(even.protectedCount, 0)
  assert.equal(even.protectedSince, undefined)
})

test('each day is the homepage calculator’s own margin, floored at zero', () => {
  const day = checkedDay(DECEMBER_28, { power: 100, efficiency: 12, discount: 20 }, market)
  assert.ok(Math.abs(day.margin - (day.rewardUsd - day.maintenanceUsd)) < 1e-12)
  assert.equal(day.receivedUsd, day.margin)
  const protectedDay = checkedDay(RECORDS[2], { power: 100, efficiency: 20, discount: 0 }, market)
  assert.equal(protectedDay.protected, true)
  assert.equal(protectedDay.receivedUsd, 0)
  const earningDay = checkedDay(RECORDS[1], { power: 100, efficiency: 20, discount: 0 }, market)
  assert.equal(earningDay.protected, false)
  assert.ok(earningDay.receivedUsd > 0)
})

test('amounts a note compares never print the same, and small amounts keep four decimals', () => {
  assert.equal(distinctDecimals(1.16208, 1.15996), 3)
  assert.equal(distinctDecimals(3.29, 2.41658), 2)
  assert.equal(distinctDecimals(1.16, 1.16), 4)
  assert.equal(smallAmountDecimals(0.00212), 4)
  assert.equal(smallAmountDecimals(0.87342), 2)
  assert.equal(smallAmountDecimals(0), 2)
  const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: addedDecimals(value) }).format(value)
  assert.equal(money(0.07257933), '$0.0726')
  assert.equal(money(0.55258), '$0.553')
  assert.equal(money(0.000866), '$0.000866')
  assert.equal(money(0.5), '$0.50')
  assert.equal(money(0), '$0.00')
  assert.equal(money(12.345), '$12.35')
})

test('the page has GoMining’s word for reward protection in each language’s address, title and H1', () => {
  const words = { en: 'reward protection', de: 'Belohnungsschutz', es: 'Protección de recompensa', pt: 'Proteção de recompensa', fr: 'Protection des récompenses', it: 'Protezione del premio', pl: 'Ochrona nagród' }
  const paths = { en: '/reward-protection', de: '/de/belohnungsschutz', es: '/es/proteccion-de-recompensa', pt: '/pt/protecao-de-recompensa', fr: '/fr/protection-des-recompenses', it: '/it/protezione-del-premio', pl: '/pl/ochrona-nagrod' }
  assert.deepEqual({ ...REWARD_PROTECTION_PATHS }, paths)
  const keys = Object.keys(rewardProtectionCopy.en).sort()
  for (const [locale, path] of Object.entries(paths)) {
    const page = findLocalizedPage(path)
    assert.equal(page.locale, locale)
    assert.equal(SITEMAP_PAGES.filter(entry => entry.path === path).length, 1)
    const copy = rewardProtectionCopy[locale]
    assert.deepEqual(Object.keys(copy).sort(), keys, `${locale} keys`)
    assert.equal(copy.rules.length, rewardProtectionCopy.en.rules.length)
    const word = words[locale].toLowerCase()
    assert.ok(copy.title.toLowerCase().includes(word), `${locale} title`)
    assert.ok(`${copy.headingPrefix} ${copy.heading}`.toLowerCase().includes(word), `${locale} H1`)
    assert.ok(copy.description.length <= 170, `${locale} description is ${copy.description.length} characters`)
    if (locale !== 'en') { assert.notEqual(copy.description, rewardProtectionCopy.en.description, `${locale} description`) }
    // The header keeps its ten links; the footer links the page in the visitor's language.
    assert.equal(navigationPages(locale).length, 10)
    assert.ok(!navigationPages(locale).some(entry => entry.basePath === paths.en))
    const footer = navigationPages(locale, { footer: true }).find(entry => entry.basePath === paths.en)
    assert.equal(footer.path, path)
    assert.ok(protectionCopy[locale].pageLink, `${locale} note link`)
    const sources = rewardProtectionSources(locale)
    assert.equal(sources.app.url, `https://app.gomining.com/assets/i18n/${locale}.json`)
  }
  assert.equal(SITEMAP_PAGES.length, 92)
})
