<script setup lang="ts">
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { SITE_NAME, SITE_URL } from '~/data/site'
import { efficiencyLevels, netPerTh, rewardChanges } from '~/utils/rewards'

// Rendered on the server from the series the daily cron stores, so the figures are in the HTML itself.
// Nothing here calls GoMining: the page shows what was recorded, and the CDN caches the result.
const { data } = await useFetch('/api/market/history', { key: 'payout-history' })
const points = computed(() => data.value?.points ?? [])
const latest = computed(() => points.value[points.value.length - 1])
const first = computed(() => points.value[0])

if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', points.value.length ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
}

// When the server rendered the page, carried to the browser so both decide the same about the age of the data.
const renderedAt = useState('rewards-rendered-at', () => Date.now())
// GoMining dates a payout by the day it is paid, early in the morning UTC, and the cron records it soon after,
// so the latest date is normally today's or yesterday's. Three days or more means recording has fallen behind.
const isBehind = computed(() => latest.value && renderedAt.value - Date.parse(`${latest.value.date}T00:00:00Z`) > 3 * 24 * 60 * 60 * 1000)

const money = (value: number, digits = 4) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
const signedMoney = (value: number) => `${value < 0 ? '−' : ''}${money(Math.abs(value))}`
const sats = (value: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const signedSats = (value: number) => `${value < 0 ? '−' : ''}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(Math.abs(value))}`
// The size of a change; `percent` adds its sign for the table, the description says more or less in words.
const size = (value: number) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.abs(value) * 100)}%`
const percent = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${size(value)}`
const day = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
// The From column: the year only when it differs from the latest payout's, so the table fits a phone.
const shortDay = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: value.slice(0, 4) === latest.value?.date.slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' })
const changeClass = (value?: number) => value === undefined || Math.abs(value) < 0.0005 ? 'text-muted' : value > 0 ? 'text-green' : 'text-[#f0a0a8]'

const changes = computed(() => rewardChanges(points.value))
const netRows = computed(() => latest.value ? efficiencyLevels(EFFICIENCY_RANGE).map(efficiency => netPerTh(latest.value!, efficiency)) : [])
// The change the description quotes: a month if the series reaches back that far, else since it began.
const headlineChange = computed(() => changes.value.find(change => change.days === 30 && change.satChange !== undefined) ?? changes.value.find(change => change.days === null && change.satChange !== undefined))

const title = computed(() => latest.value
  ? `GoMining daily reward: ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(latest.value.rewardSatPerThDay)} sat per TH (${day(latest.value.date)})`
  : 'GoMining daily reward per TH and its history')
const description = computed(() => {
  if (!latest.value) {
    return "GoMining's daily pool reward per TH in sat and USD, recorded every day, with what one TH nets after electricity and the service fee at 12 to 20 W/TH."
  }
  const paid = `GoMining paid ${sats(latest.value.rewardSatPerThDay)} sat (${money(latest.value.rewardUsdPerThDay)}) per TH on ${day(latest.value.date)}`
  const change = headlineChange.value
  let compared = ''
  if (change?.from && change.satChange !== undefined) {
    // The date, not "30 days earlier": a missed day leaves the compared point a day or two further back.
    const then = `on ${day(change.from.date)}`
    compared = Math.abs(change.satChange) < 0.0005
      ? `, the same as ${then}`
      : `, ${size(change.satChange)} ${change.satChange > 0 ? 'more' : 'less'} than ${then}`
  }
  return `${paid}${compared}. Daily history since ${day(first.value!.date)} and what one TH nets at 12 to 20 W/TH.`
})
usePageMeta(title, description)

// The recorded series, described for search engines as the dataset it is. Only what the page shows.
useHead(() => ({
  script: latest.value
    ? [{
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          '@id': `${SITE_URL}/rewards#dataset`,
          name: 'GoMining daily pool reward per TH',
          description: `GoMining's daily pool payout per TH in satoshis and US dollars, with the Bitcoin rate, electricity price and service fee GoMining applied that day, recorded once a day by ${SITE_NAME} since ${day(first.value!.date)}.`,
          url: `${SITE_URL}/rewards`,
          isAccessibleForFree: true,
          inLanguage: 'en',
          creator: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
          temporalCoverage: `${first.value!.date}/${latest.value.date}`,
          dateModified: latest.value.date,
          variableMeasured: ['Pool reward per TH per day (sat)', 'Pool reward per TH per day (USD)', 'Bitcoin rate (USD)', 'Electricity price (USD per kWh)', 'Service fee (USD per TH per day)'],
          distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE_URL}/api/market/history` }
        })
      }]
    : []
}))

const panel = 'rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]'
const sectionTitle = 'text-[14px] font-[550]'
const sectionLead = 'mt-1 text-[12px] leading-[1.6] text-dim'
const th = 'whitespace-nowrap border-b border-border pb-2 pl-3 text-right font-normal text-dim first:pl-0 first:text-left'
const td = 'whitespace-nowrap border-b border-[#22252f] py-[7px] pl-3 text-right first:pl-0 first:text-left'
// Payout and service fee are the same on every row and shown above, so phones drop those two columns.
const wideOnly = 'to-480:hidden'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 from-1600:mb-10 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:text-[28px] to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">daily reward</span> per TH
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        What GoMining's pool paid for one TH each day, recorded here every morning after GoMining publishes it, and what that leaves after electricity and the service fee.
      </p>
    </section>

    <p v-if="!latest" :class="panel" class="text-[14px] leading-[1.7] text-muted">
      No payout has been recorded yet. The first day is added after GoMining's next payout, between 04:00 and 05:00 UTC.
    </p>

    <template v-else>
      <section class="grid grid-cols-[1.1fr_1fr] gap-6 to-800:grid-cols-[minmax(0,1fr)]" aria-label="Latest reward">
        <div :class="panel" class="min-w-0 bg-[image:radial-gradient(ellipse_at_15%_0%,#7950ad14,transparent_60%),none]">
          <span class="text-[12px] text-muted">Latest recorded payout · {{ day(latest.date) }}</span>
          <p class="mt-2 font-display text-[length:clamp(34px,4vw,48px)] font-[650] leading-[1.15] tracking-[-1.5px] tabular-nums">
            {{ sats(latest.rewardSatPerThDay) }} <span class="font-sans text-[16px] font-normal tracking-normal text-dim">sat / TH / day</span>
          </p>
          <p class="mt-2 text-[16px] tabular-nums text-label">
            {{ money(latest.rewardUsdPerThDay) }} <span class="text-[14px] text-dim">per TH per day, at GoMining's rate of {{ money(latest.btcPriceUsd, 0) }} per BTC</span>
          </p>
          <p class="mt-4 text-[12px] leading-[1.6] text-dim">
            Electricity {{ money(latest.kwhPriceUsd, 3) }} / kWh · Service fee {{ money(latest.serviceUsdPerThDay) }} / TH / day, as GoMining charged them that day.
          </p>
          <p v-if="isBehind" class="mt-3 text-[12px] leading-[1.6] text-[#d9c38b]">
            No later payout has been recorded yet, so this is not today's figure.
          </p>
        </div>

        <div :class="panel" class="min-w-0">
          <h2 :class="sectionTitle">
            How it has changed
          </h2>
          <p :class="sectionLead">
            The latest payout per TH, in sat and in USD, next to the recorded day that many days earlier.
          </p>
          <table class="mt-4 w-full border-collapse text-[12px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="th">
                  Period
                </th>
                <th scope="col" :class="th">
                  From
                </th>
                <th scope="col" :class="th">
                  sat
                </th>
                <th scope="col" :class="th">
                  USD
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="change in changes" :key="change.days ?? 'all'">
                <th scope="row" :class="td" class="font-normal text-label">
                  {{ change.days === null ? 'Since start' : `${change.days} days` }}
                </th>
                <template v-if="change.from">
                  <td :class="td" class="text-dim">
                    {{ shortDay(change.from.date) }}
                  </td>
                  <td :class="[td, changeClass(change.satChange)]">
                    {{ change.satChange === undefined ? '–' : percent(change.satChange) }}
                  </td>
                  <td :class="[td, changeClass(change.usdChange)]">
                    {{ change.usdChange === undefined ? '–' : percent(change.usdChange) }}
                  </td>
                </template>
                <td v-else colspan="3" :class="td" class="text-dim">
                  Not recorded yet
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="mt-6" :class="panel" aria-labelledby="net-title">
        <h2 id="net-title" :class="sectionTitle">
          What one TH nets at each efficiency
        </h2>
        <p :class="sectionLead">
          The payout of {{ day(latest.date) }} minus that day's electricity for the miner's W/TH and the service fee, before any GoMining discount. The calculator works out the same for a whole miner.
        </p>
        <div class="mt-4 overflow-x-auto">
          <table class="w-full border-collapse text-[12px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="th">
                  Efficiency
                </th>
                <th scope="col" :class="[th, wideOnly]">
                  Payout
                </th>
                <th scope="col" :class="th">
                  Electricity
                </th>
                <th scope="col" :class="[th, wideOnly]">
                  Service
                </th>
                <th scope="col" :class="th">
                  Net / day
                </th>
                <th scope="col" :class="th">
                  Net sat
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in netRows" :key="row.efficiency">
                <th scope="row" :class="td" class="font-normal text-label">
                  {{ row.efficiency }} W/TH
                </th>
                <td :class="[td, wideOnly]" class="text-muted">
                  {{ money(latest.rewardUsdPerThDay) }}
                </td>
                <td :class="td" class="text-muted">
                  −{{ money(row.electricityUsd) }}
                </td>
                <td :class="[td, wideOnly]" class="text-muted">
                  −{{ money(latest.serviceUsdPerThDay) }}
                </td>
                <td :class="[td, row.netUsd < 0 ? 'text-[#f0a0a8]' : 'text-text']" class="font-medium">
                  {{ signedMoney(row.netUsd) }}
                </td>
                <td :class="td" class="text-muted">
                  {{ signedSats(row.netSat) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <a href="/" class="transition-control focus-ring mt-4 inline-flex items-center gap-2 text-[14px] text-purple no-underline hover:text-text">
          Profit, ROI and payback for a whole miner<AppIcon name="arrow" class="h-[15px] w-[15px]" />
        </a>
      </section>

      <PayoutHistory :points="points" />

      <section class="mt-6" :class="panel" aria-labelledby="why-title">
        <h2 id="why-title" :class="sectionTitle">
          Why the reward moves
        </h2>
        <div class="mt-3 max-w-[760px] space-y-3 text-[14px] leading-[1.75] text-muted">
          <p>
            GoMining pays out what its pool mines, shared out per TH. In satoshis, that mostly follows Bitcoin's mining difficulty. The network resets it about every two weeks so that a block still takes ten minutes on average: when more hashrate joins, each TH wins a smaller share of the same blocks and the sat figure falls; when hashrate leaves, it rises. Transaction fees add a little on busy days.
          </p>
          <p>
            In dollars, the Bitcoin price moves it as well. GoMining converts the day's payout at its own BTC rate, so the USD figure can jump from one day to the next while the sat figure barely changes.
          </p>
          <p>
            Electricity and the service fee are charged in dollars, so a lower dollar payout leaves less after them, and the less efficient a miner, the sooner it nets nothing.
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
