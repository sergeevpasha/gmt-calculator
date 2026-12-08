<script setup lang="ts">
import { INVESTMENT_BUDGETS } from '~/composables/useInvest'
import { GOMINING_DOCS, faqJsonLd } from '~/data/faq'
import type { FaqItem } from '~/data/faq'
import { SITE_URL } from '~/data/site'
import { comparePayoutHistory, paybackRows } from '~/utils/worthIt'

const [{ data: market }, { data: history }] = await Promise.all([
  useFetch('/api/market', { deep: false }),
  useFetch('/api/market/history', { key: 'payout-history', deep: false })
])
const rows = computed(() => market.value ? paybackRows(market.value) : [])
const positiveRows = computed(() => rows.value.filter(row => row.netPayoutUsd > 0).length)
const trend = computed(() => comparePayoutHistory(history.value?.points ?? [], market.value))
const gapGroups = computed(() => {
  const { archiveGaps, afterArchiveGap } = trend.value
  return [
    { label: 'Within the archive', gaps: archiveGaps },
    { label: 'After the archive', gaps: afterArchiveGap ? [afterArchiveGap] : [] }
  ].filter(group => group.gaps.length > 0)
})

const terms = 'https://gomining.com/terms'
const faq: FaqItem[] = [
  {
    id: 'legit',
    question: 'Is GoMining legit?',
    answer: [{
      paragraph: [
        'GoMining identifies BMINE (BVI) Limited as the issuer of its digital miners. Its terms describe a miner as an entitlement to a specified amount of Bitcoin mining capacity. The payout figures on this page come from GoMining itself. ',
        { text: 'GoMining terms, sections 2 and 37', href: terms }
      ]
    }]
  },
  {
    id: 'withdraw-btc',
    question: 'Can you withdraw GoMining rewards?',
    answer: [{
      paragraph: [
        'GoMining says a BTC withdrawal to an external wallet requires identity verification and at least one miner created directly on the platform. You confirm the withdrawal with two-factor authentication. The fee varies and is shown before you confirm. ',
        { text: 'GoMining BTC withdrawal rules', href: GOMINING_DOCS.rewards }
      ]
    }]
  },
  {
    id: 'reward-change',
    question: 'Why can GoMining rewards go down?',
    answer: [{
      paragraph: [
        'Higher Bitcoin mining difficulty can reduce the pool reward per TH in satoshis. A lower Bitcoin price reduces the dollar value of the same satoshi payout, leaving less after dollar-denominated fees. ',
        { text: 'GoMining guide to rewards and fees', href: GOMINING_DOCS.about }
      ]
    }]
  }
]

usePageMeta('Is GoMining worth it? Payback, fees and reward history', 'Compare GoMining miners by efficiency and budget using the latest reported payout, fees and prices. See how rewards have changed and what it takes to break even.')
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({ '@context': 'https://schema.org', ...faqJsonLd(faq, `${SITE_URL}/is-gomining-worth-it`) })
  }]
})

const usd = (value: number, digits = 2) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits })
const sats = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percent = (value: number | undefined) => value === undefined
  ? '—'
  : value.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const day = (value: string) => new Date(value).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const stamp = (value: string) => new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

const panel = 'rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]'
const heading = 'font-display text-[20px] font-[650] tracking-[-.35px]'
const copy = 'text-[14px] leading-[1.7] text-muted'
const link = 'transition-control focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
const stat = 'mt-1 font-display text-[23px] font-[650] tracking-[-.45px] tabular-nums'
const th = 'border-b border-border px-2.5 py-2 text-right font-medium text-muted first:pl-0 first:text-left last:pr-0'
const td = 'border-b border-border px-2.5 py-2.5 text-right first:pl-0 first:text-left last:pr-0'
</script>

<template>
  <article class="mx-auto max-w-[940px] pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <header class="mb-7">
      <h1 class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        Is <span class="text-purple">GoMining</span> worth it?
      </h1>
      <p class="mt-3 max-w-[670px] text-[16px] leading-[1.65] text-muted">
        A digital miner pays back when its Bitcoin rewards after fees add up to the purchase price. Compare GoMining's latest reported payout with the cost of buying and running a miner.
      </p>
    </header>

    <section v-if="market" :class="panel" class="bg-[image:radial-gradient(ellipse_at_10%_0%,#7950ad16,transparent_65%)]" aria-labelledby="market-title">
      <h2 id="market-title" :class="heading">
        Latest market reading
      </h2>
      <p class="mt-1.5 text-[13px] leading-[1.65] text-muted">
        Payout dated <time :datetime="market.incomeDate">{{ day(market.incomeDate) }}</time> UTC. Market data last updated <time :datetime="market.fetchedAt">{{ stamp(market.fetchedAt) }} UTC</time>.
      </p>
      <p v-if="market.source === 'snapshot'" class="mt-2 text-[13px] leading-[1.6] text-[#d9c38b]">
        The live market feed is unavailable. These estimates use the saved reading dated above.
      </p>
      <dl class="mt-5 grid grid-cols-[1.3fr_1fr_1fr] gap-4 border-y border-border py-4 to-600:grid-cols-2 to-600:gap-y-3">
        <div class="to-600:col-span-full">
          <dt class="text-[13px] text-muted">
            Gross pool reward per TH per day
          </dt>
          <dd :class="stat">
            {{ sats(market.rewardSatPerThDay) }} <span class="text-[14px] text-label">sat</span>
          </dd>
          <dd class="text-[13px] text-muted">
            {{ usd(market.rewardUsdPerThDay, 4) }} at GoMining's rate of {{ usd(market.btcPriceUsd) }} per BTC
          </dd>
        </div>
        <div>
          <dt class="text-[13px] text-muted">
            Electricity rate
          </dt>
          <dd :class="stat">
            {{ usd(market.kwhPriceUsd, 3) }} <span class="text-[13px] text-label">/ kWh</span>
          </dd>
        </div>
        <div>
          <dt class="text-[13px] text-muted">
            Service fee
          </dt>
          <dd :class="stat">
            {{ usd(market.serviceUsdPerThDay, 4) }} <span class="text-[13px] text-label">/ TH / day</span>
          </dd>
        </div>
      </dl>
      <p :class="copy" class="mt-4">
        <strong v-if="positiveRows === 0" class="font-[650] text-text">At these rates, full maintenance fees leave no BTC payout at any efficiency shown.</strong>
        <strong v-else class="font-[650] text-text">At these rates, {{ positiveRows }} of {{ rows.length }} efficiencies earn a positive BTC payout before discounts.</strong>
        <a href="/api/market" :class="link">GoMining market data used here</a>
      </p>
    </section>
    <p v-else :class="[panel, copy]">
      The GoMining market reading is unavailable. Payback and fee estimates appear when the reading is available.
    </p>

    <section v-if="market" class="mt-6" :class="panel" aria-labelledby="payback-title">
      <h2 id="payback-title" :class="heading">
        Payback by budget and efficiency
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        Each example uses the largest whole-TH size that fits the budget at that efficiency. The calculator uses GoMining's primary-market prices and estimates unlisted combinations from its price tiers and valuation rates. <a href="/#sources-title" :class="link">Prices, inputs and formulas</a>
      </p>
      <div class="focus-ring mt-4 overflow-x-auto" role="region" aria-labelledby="payback-title" tabindex="0">
        <table class="w-full min-w-[510px] border-collapse text-[13px] tabular-nums" aria-labelledby="payback-title">
          <thead>
            <tr>
              <th scope="col" :class="th">
                Efficiency
              </th>
              <th v-for="budget in INVESTMENT_BUDGETS" :key="budget" scope="col" :class="th">
                {{ usd(budget, 0) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.efficiency">
              <th scope="row" :class="td" class="whitespace-nowrap font-medium text-label">
                {{ row.efficiency }} W/TH
              </th>
              <td v-for="(estimate, index) in row.estimates" :key="INVESTMENT_BUDGETS[index]" :class="td">
                <template v-if="estimate">
                  <span class="block font-medium" :class="estimate.days === null ? 'text-muted' : 'text-text'">
                    {{ estimate.days === null ? 'No payback' : `${estimate.days.toLocaleString('en-US')} days` }}
                  </span>
                  <span class="block whitespace-nowrap text-[12px] text-dim">{{ estimate.power.toLocaleString('en-US') }} TH · {{ usd(estimate.price) }}</span>
                </template>
                <span v-else class="text-muted">Below 1 TH</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p :class="copy" class="mt-3 max-w-[740px]">
        Payback divides the modeled purchase price by the daily payout after full maintenance fees. The NFT calculator uses the same formula when you enter the same payout, BTC rate and discount. Payback assumes those rates stay fixed and uses only the amount spent on the miner. Figures are rounded for display.
      </p>
    </section>

    <section v-if="market" class="mt-6" :class="panel" aria-labelledby="fees-title">
      <h2 id="fees-title" :class="heading">
        What the fees take
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        In Mining Mode, each TH earns the pool rate shown above. Daily electricity per TH is the kWh rate times W/TH times 24 hours, divided by 1,000. GoMining adds a service fee per TH. The table shows daily USD amounts for 1 TH before discounts. A day when fees use up the reward pays zero. <a :href="GOMINING_DOCS.about" :class="link">GoMining fee formulas</a> · <a href="https://gomining.com/faq" :class="link">GoMining payout FAQ</a>
      </p>
      <table class="mt-3 w-full border-collapse text-[13px] tabular-nums" aria-labelledby="fees-title">
        <thead>
          <tr>
            <th scope="col" :class="th">
              W/TH
            </th>
            <th scope="col" :class="th">
              Electricity
            </th>
            <th scope="col" :class="th">
              Total fees
            </th>
            <th scope="col" :class="th">
              Net payout
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.efficiency">
            <th scope="row" :class="td" class="font-medium text-label">
              {{ row.efficiency }}
            </th>
            <td :class="td" class="text-muted">
              {{ usd(row.electricityUsd, 4) }}
            </td>
            <td :class="td" class="text-muted">
              {{ usd(row.feesUsd, 4) }}
            </td>
            <td :class="td">
              {{ row.netPayoutUsd > 0 && row.netPayoutUsd < 0.0001 ? '<$0.0001' : usd(row.netPayoutUsd, 4) }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="trend-title">
      <h2 id="trend-title" :class="heading">
        How the reward per TH has changed
      </h2>
      <template v-if="trend.first && trend.latest && trend.change">
        <p :class="copy" class="mt-2">
          Gross pool reward before fees. The USD amounts use GoMining's BTC rate for each payout date.
        </p>
        <table class="mt-3 w-full border-collapse text-[13px] tabular-nums" aria-labelledby="trend-title">
          <thead>
            <tr>
              <th scope="col" :class="th">
                Payout date (UTC)
              </th>
              <th scope="col" :class="th">
                sat / TH
              </th>
              <th scope="col" :class="th">
                USD / TH
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="point in [trend.first, trend.latest]" :key="point.date">
              <th scope="row" :class="td" class="font-medium text-label">
                <time :datetime="point.date">{{ day(point.date) }}</time>
              </th>
              <td :class="td">
                {{ sats(point.rewardSatPerThDay) }}
              </td>
              <td :class="td">
                {{ usd(point.rewardUsdPerThDay, 4) }}
              </td>
            </tr>
            <tr>
              <th scope="row" :class="td" class="font-medium text-label">
                Change
              </th>
              <td :class="td">
                {{ percent(trend.change.satChange) }}
              </td>
              <td :class="td">
                {{ percent(trend.change.usdChange) }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="trend.recordedThrough" :class="copy" class="mt-3">
          The last archived reading is dated <time :datetime="trend.recordedThrough.date">{{ day(trend.recordedThrough.date) }}</time> UTC.
          <template v-if="trend.latest.date > trend.recordedThrough.date">
            The later figure comes from the market reading above.
          </template>
        </p>
        <div v-if="gapGroups.length" class="mt-3" :class="copy">
          <h3 class="font-medium text-label">
            Missing payout dates (UTC)
          </h3>
          <dl class="space-y-1">
            <div v-for="group in gapGroups" :key="group.label">
              <dt class="inline font-medium text-label">
                {{ group.label }}
              </dt>
              <dd class="ml-2 inline">
                <span v-for="(gap, index) in group.gaps" :key="gap.start"><template v-if="index > 0">, </template><time :datetime="gap.start">{{ day(gap.start) }}</time><template v-if="gap.end !== gap.start"> to <time :datetime="gap.end">{{ day(gap.end) }}</time></template></span>
              </dd>
            </div>
          </dl>
        </div>
      </template>
      <p v-else :class="copy" class="mt-2">
        A change needs two different payout dates. Too few are available to compare here right now.
      </p>
      <p :class="copy" class="mt-3">
        <a href="/rewards" :class="link">Daily GoMining reward history</a> · <a href="/api/market/history" :class="link">Recorded payout data</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="risk-title">
      <h2 id="risk-title" :class="heading">
        What has to hold for payback?
      </h2>
      <div class="mt-2 max-w-[740px] space-y-3" :class="copy">
        <p>
          <strong class="font-[650] text-label">Rewards have to exceed fees.</strong>
          <template v-if="rows[0]">
            At {{ rows[0].efficiency }} W/TH, the gross reward has to exceed {{ usd(rows[0].feesUsd, 4) }} per TH per day at the shown rates before discounts.
          </template>
          A lower BTC price or smaller pool payout makes that harder. Account discounts reduce maintenance while they apply. <a :href="GOMINING_DOCS.maintenance" :class="link">GoMining maintenance and discounts</a>
        </p>
        <p>
          <strong class="font-[650] text-label">The surplus has to last.</strong> Longer payback periods give mining difficulty, exchange rates and fees more time to change. The estimates cover the miner price and daily maintenance. Any upgrades, reinvestment, taxes and costs to pay or withdraw are separate from the examples.
        </p>
        <p>
          <strong class="font-[650] text-label">Resale depends on a buyer.</strong> Payback here comes from mining rewards alone. GoMining's terms set rules for which miners can be listed, and a sale depends on a buyer at the listed price. <a :href="terms" :class="link">GoMining terms, section 8.7</a>
        </p>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="check-title">
      <h2 id="check-title" :class="heading">
        Check your own numbers
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        Use the Investment calculator to enter a budget and fee discount. For a miner you already own, select the NFT calculator and enter its TH, W/TH and discount. Both use the Bitcoin price and the reward per TH fields at the top of the calculator page, so you can try different values for either. <a href="/" :class="link">Open the calculators</a>
      </p>
    </section>

    <GoMiningFaq :items="faq" />
  </article>
</template>
