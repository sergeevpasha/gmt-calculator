<script setup lang="ts">
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { englishRewardsMeta } from '~/data/locales/en'
import { GUIDE_PATHS, HOME_PATHS, LOCALES, MAINTENANCE_PATHS, REWARD_PROTECTION_PATHS, REWARDS_PATHS } from '~/data/locales/routes'
import type { HistoryPoint } from '~/data/gomining'
import { MINER_WARS_REWARDS_PATH } from '~/data/pages'
import { SITE_NAME, SITE_URL } from '~/data/site'
import { protectionCopy, protectionSources } from '~/data/locales/protection'
import { breakevenEfficiency } from '~/utils/rewardProtection'
import { dailyChange, efficiencyLevels, netPerTh, rewardChanges } from '~/utils/rewards'

const { copy, formats, locale, languageTag } = useSiteLocale()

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

const money = (value: number, digits = 4) => formats.value.money(value, digits)
const signedMoney = (value: number) => `${value < 0 ? '−' : ''}${money(Math.abs(value))}`
const sats = (value: number) => formats.value.number(value, 2, 2)
const signedSats = (value: number) => `${value < 0 ? '−' : ''}${formats.value.number(Math.abs(value), 1)}`
// The size of a change; the table adds its sign and the description says more or less in words.
const size = (value: number) => formats.value.percent(Math.abs(value))
const percent = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${size(value)}`
const formatDay = (value: string) => formats.value.date(value)
// The From column: the year only when it differs from the latest payout's, so the table fits a phone.
const shortDay = (value: string) => formats.value.date(value, {
  day: 'numeric',
  month: 'short',
  year: value.slice(0, 4) === latest.value?.date.slice(0, 4) ? undefined : 'numeric'
})
const changeClass = (value?: number) => value === undefined || Math.abs(value) < 0.0005 ? 'text-muted' : value > 0 ? 'text-green' : 'text-[#f0a0a8]'

const changes = computed(() => rewardChanges(points.value))
const netRows = computed(() => latest.value ? efficiencyLevels(EFFICIENCY_RANGE).map(efficiency => netPerTh(latest.value!, efficiency)) : [])
// Under reward protection a row below zero receives 0 sat; its margin is the shortfall (utils/rewardProtection.ts).
const protection = computed(() => protectionCopy[locale.value])
const protectionLinks = computed(() => protectionSources(locale.value))
const breakevens = computed(() => {
  const point = latest.value
  if (!point) { return '' }
  const at = (discount: number) => formats.value.number(breakevenEfficiency({ rewardUsdPerTh: point.rewardUsdPerThDay, kwhPriceUsd: point.kwhPriceUsd, serviceUsdPerThDay: point.serviceUsdPerThDay, discount }), 2, 2)
  return protection.value.breakevens(at(0), at(10), at(20))
})
// The latest payout against the one recorded before it, split into what moved it, as the sentences the page
// shows. Rendered on the server with the rest, so the dated explanation is in the HTML itself.
const signed = (value: number, text: string) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${text}`
const dayFigures = (point: HistoryPoint) => ({ date: formatDay(point.date), sats: sats(point.rewardSatPerThDay), usd: money(point.rewardUsdPerThDay) })
const dayText = computed(() => {
  const change = dailyChange(points.value)
  const messages = copy.value.rewards
  if (!change) { return undefined }
  const { latest, previous } = change
  if (!previous) { return { only: messages.dayOnly(formatDay(latest.date)) } }
  const gap = change.gap && messages.dayGap(formatDay(change.gap.start), formatDay(change.gap.end), formatDay(previous.date))
  if (change.negligible) {
    return { gap, same: messages.daySame(formatDay(latest.date), sats(latest.rewardSatPerThDay), money(latest.rewardUsdPerThDay), formatDay(previous.date)) }
  }
  const satChange = change.satChange ?? 0
  const usdChange = (value = 0) => signed(value, money(Math.abs(value)))
  const satText = signed(satChange, sats(Math.abs(satChange)))
  const relativeText = (value?: number) => value === undefined ? '–' : percent(value)
  const serviceUsd = change.serviceUsd ?? 0
  const fee = Math.abs(serviceUsd) < 1e-9
    ? messages.dayFeeSame(money(latest.serviceUsdPerThDay))
    : messages.dayFee(money(previous.serviceUsdPerThDay), money(latest.serviceUsdPerThDay), usdChange(serviceUsd))
  const electricity = Math.abs(change.kwhChange ?? 0) < 1e-9 ? '' : messages.dayElectricity(money(previous.kwhPriceUsd, 3), money(latest.kwhPriceUsd, 3))
  return {
    gap,
    paid: messages.dayPaid(dayFigures(latest), dayFigures(previous), {
      sats: satText,
      satPercent: relativeText(change.satRelative),
      usd: usdChange(change.usdChange),
      usdPercent: relativeText(change.usdRelative)
    }),
    parts: [
      {
        label: messages.dayNetworkLabel,
        text: change.networkNegligible ? messages.dayNetworkSame(sats(latest.rewardSatPerThDay)) : messages.dayNetwork(satText, usdChange(change.networkUsd))
      },
      {
        label: messages.dayPriceLabel,
        text: change.priceNegligible
          ? messages.dayPriceSame(money(latest.btcPriceUsd, 0))
          : messages.dayPrice(money(previous.btcPriceUsd, 0), money(latest.btcPriceUsd, 0), usdChange(change.priceUsd))
      },
      { label: messages.dayFeeLabel, text: fee + electricity }
    ]
  }
})

// Quote the 30-day change when available, otherwise quote the change since the first payout.
const headlineChange = computed(() => changes.value.find(change => change.days === 30 && change.satChange !== undefined) ?? changes.value.find(change => change.days === null && change.satChange !== undefined))

const title = computed(() => {
  if (locale.value === 'en') { return englishRewardsMeta.title }
  if (!latest.value) { return copy.value.rewards.titleEmpty }
  return copy.value.rewards.title(formats.value.number(latest.value.rewardSatPerThDay, 1), formatDay(latest.value.date))
})
const description = computed(() => {
  if (locale.value === 'en') { return englishRewardsMeta.description }
  const messages = copy.value.rewards
  if (!latest.value) { return messages.descriptionEmpty }
  const paid = messages.descriptionPaid(sats(latest.value.rewardSatPerThDay), money(latest.value.rewardUsdPerThDay), formatDay(latest.value.date))
  const change = headlineChange.value
  let compared = ''
  if (change?.from && change.satChange !== undefined) {
    const then = formatDay(change.from.date)
    compared = Math.abs(change.satChange) < 0.0005
      ? messages.descriptionSame(then)
      : messages.descriptionChange(size(change.satChange), change.satChange > 0, then)
  }
  return `${paid}${compared}. ${messages.descriptionSince(formatDay(first.value!.date))}`
})
usePageMeta(title, description)
const pageUrl = computed(() => SITE_URL + REWARDS_PATHS[locale.value])

// The recorded series, described for search engines as the dataset it is. Only what the page shows.
useHead(() => ({
  script: latest.value
    ? [{
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          '@id': `${pageUrl.value}#dataset`,
          name: copy.value.rewards.datasetName,
          description: copy.value.rewards.datasetDescription(SITE_NAME, formatDay(first.value!.date)),
          url: pageUrl.value,
          isAccessibleForFree: true,
          inLanguage: languageTag.value,
          creator: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
          temporalCoverage: `${first.value!.date}/${latest.value.date}`,
          dateModified: latest.value.date,
          variableMeasured: copy.value.rewards.datasetVariables,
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
        GoMining<span v-if="locale === 'fr'">&#8239;:</span><span v-else-if="locale !== 'en'">:</span> <span class="text-purple">{{ copy.rewards.heading }}</span> {{ copy.rewards.perTh }}
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        {{ copy.rewards.intro }}
      </p>
      <a v-if="locale === 'fr' || locale === 'it' || locale === 'pl'" :href="GUIDE_PATHS[locale]" :hreflang="locale" class="focus-ring mt-3 inline-block rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">{{ copy.home.worthLink }}</a>
      <a v-if="locale === 'en'" :href="MINER_WARS_REWARDS_PATH" class="focus-ring mt-3 inline-block rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Compare a Miner Wars cycle with solo mining</a>
      <a v-else-if="locale === 'de'" :href="MAINTENANCE_PATHS.de" hreflang="de" class="focus-ring mt-3 inline-block rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Wartungskosten nach Rabatt berechnen</a>
      <a v-else-if="locale === 'pt'" :href="MAINTENANCE_PATHS.pt" hreflang="pt-BR" class="focus-ring mt-3 inline-block rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Calcular taxas de manutenção com descontos</a>
      <a v-else-if="locale === 'fr'" :href="MAINTENANCE_PATHS.fr" hreflang="fr" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Estimer les frais de maintenance après réductions</a>
      <a v-else-if="locale === 'it'" :href="MAINTENANCE_PATHS.it" hreflang="it" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Stima i costi di manutenzione dopo gli sconti</a>
      <a v-else-if="locale === 'pl'" :href="MAINTENANCE_PATHS.pl" hreflang="pl" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Oszacuj opłaty za utrzymanie po zniżkach</a>
    </section>

    <p v-if="!latest" :class="panel" class="text-[14px] leading-[1.7] text-muted">
      {{ copy.rewards.empty }}
    </p>

    <template v-else>
      <section class="grid grid-cols-[1.1fr_1fr] gap-6 to-800:grid-cols-[minmax(0,1fr)]" :aria-label="copy.rewards.latestReward">
        <div :class="panel" class="min-w-0 bg-[image:radial-gradient(ellipse_at_15%_0%,#7950ad14,transparent_60%),none]">
          <span class="text-[12px] text-muted">{{ copy.rewards.recorded }} · {{ formatDay(latest.date) }}</span>
          <p class="mt-2 font-display text-[length:clamp(34px,4vw,48px)] font-[650] leading-[1.15] tracking-[-1.5px] tabular-nums">
            {{ sats(latest.rewardSatPerThDay) }} <span class="font-sans text-[16px] font-normal tracking-normal text-dim">{{ copy.rewards.dayUnit }}</span>
          </p>
          <p class="mt-2 text-[16px] tabular-nums text-label">
            {{ money(latest.rewardUsdPerThDay) }} <span class="text-[14px] text-dim">{{ copy.rewards.rateDetails(money(latest.btcPriceUsd, 0)) }}</span>
          </p>
          <p class="mt-4 text-[12px] leading-[1.6] text-dim">
            {{ copy.rewards.fees(money(latest.kwhPriceUsd, 3), money(latest.serviceUsdPerThDay)) }}
          </p>
          <p v-if="isBehind" class="mt-3 text-[12px] leading-[1.6] text-[#d9c38b]">
            {{ copy.rewards.behind }}
          </p>
        </div>

        <div :class="panel" class="min-w-0">
          <h2 :class="sectionTitle">
            {{ copy.rewards.changed }}
          </h2>
          <p :class="sectionLead">
            {{ copy.rewards.changedDetails }}
          </p>
          <table class="mt-4 w-full border-collapse text-[12px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="th">
                  {{ copy.rewards.period }}
                </th>
                <th scope="col" :class="th">
                  {{ copy.rewards.from }}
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
                  {{ change.days === null ? copy.rewards.sinceStart : copy.rewards.days(change.days) }}
                </th>
                <td v-if="change.targetDate" :class="td" class="text-dim">
                  <time :datetime="change.targetDate">{{ shortDay(change.targetDate) }}</time>
                </td>
                <template v-if="change.from">
                  <td :class="[td, changeClass(change.satChange)]">
                    {{ change.satChange === undefined ? '–' : percent(change.satChange) }}
                  </td>
                  <td :class="[td, changeClass(change.usdChange)]">
                    {{ change.usdChange === undefined ? '–' : percent(change.usdChange) }}
                  </td>
                </template>
                <td v-else :colspan="change.targetDate ? 2 : 3" :class="td" class="!whitespace-normal text-dim">
                  {{ copy.rewards.missing }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="dayText" class="mt-6" :class="panel" aria-labelledby="day-title">
        <h2 id="day-title" :class="sectionTitle">
          {{ copy.rewards.dayTitle }}
        </h2>
        <div class="mt-3 max-w-[760px] space-y-3 text-[14px] leading-[1.75] text-muted">
          <p v-if="dayText.only">
            {{ dayText.only }}
          </p>
          <p v-if="dayText.gap">
            {{ dayText.gap }}
          </p>
          <p v-if="dayText.same" class="text-label">
            {{ dayText.same }}
          </p>
          <template v-if="dayText.paid">
            <p class="text-label">
              {{ dayText.paid }}
            </p>
            <ul class="list-disc space-y-1 pl-5">
              <li v-for="part in dayText.parts" :key="part.label">
                <strong class="font-medium text-label">{{ part.label }}</strong> {{ part.text }}
              </li>
            </ul>
            <p class="text-[12px] leading-[1.6] text-dim">
              {{ copy.rewards.daySum }}
            </p>
          </template>
        </div>
      </section>

      <section class="mt-6" :class="panel" aria-labelledby="net-title">
        <h2 id="net-title" :class="sectionTitle">
          {{ copy.rewards.netTitle }}
        </h2>
        <p :class="sectionLead">
          {{ copy.rewards.netDetails(formatDay(latest.date)) }}
        </p>
        <div class="mt-4 overflow-x-auto">
          <table class="w-full border-collapse text-[12px] tabular-nums to-360:text-[11px] to-360:[&_:is(th,td):not(:first-child)]:pl-1 to-360:[&_thead_th]:whitespace-normal">
            <thead>
              <tr>
                <th scope="col" :class="th">
                  {{ copy.rewards.efficiency }}
                </th>
                <th scope="col" :class="[th, wideOnly]">
                  {{ copy.rewards.payout }}
                </th>
                <th scope="col" :class="th">
                  {{ copy.rewards.electricity }}
                </th>
                <th scope="col" :class="[th, wideOnly]">
                  {{ copy.rewards.service }}
                </th>
                <th scope="col" :class="th">
                  {{ protection.margin }}
                </th>
                <th scope="col" :class="th">
                  {{ protection.receivedSat }}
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
                <td :class="td" :data-protected="row.protected || undefined" class="text-muted">
                  {{ signedSats(row.receivedSat) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-3 max-w-[760px] text-[12px] leading-[1.6] text-dim" data-breakevens>
          {{ breakevens }}
        </p>
        <p class="mt-2 max-w-[760px] text-[12px] leading-[1.6] text-dim">
          {{ protection.rewardsNote }}
          {{ protection.sources }}
          <a :href="protectionLinks.docs.href" :hreflang="protectionLinks.docs.hreflang" class="text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text">{{ protection.docs }}</a>,
          <a :href="protectionLinks.app.href" :hreflang="protectionLinks.app.hreflang" class="text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text">{{ protection.app }}</a>.
        </p>
        <p class="mt-2 max-w-[760px] text-[12px] leading-[1.6]">
          <a :href="REWARD_PROTECTION_PATHS[locale]" :hreflang="LOCALES[locale].tag" class="text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text" data-reward-protection-link>{{ protection.pageLink }}</a>
        </p>
        <a :href="HOME_PATHS[locale]" class="transition-control focus-ring mt-4 inline-flex items-center gap-2 text-[14px] text-purple no-underline hover:text-text">
          {{ copy.rewards.calculatorLink }}<AppIcon name="arrow" class="h-[15px] w-[15px] shrink-0" />
        </a>
      </section>

      <PayoutHistory :points="points" />

      <section class="mt-6" :class="panel" aria-labelledby="why-title">
        <h2 id="why-title" :class="sectionTitle">
          {{ copy.rewards.why }}
        </h2>
        <div class="mt-3 max-w-[760px] space-y-3 text-[14px] leading-[1.75] text-muted">
          <p>
            {{ copy.rewards.whyHashrate }}
          </p>
          <p>
            {{ copy.rewards.whyBitcoinPrice }}
          </p>
          <p>
            {{ copy.rewards.whyFees }}
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
