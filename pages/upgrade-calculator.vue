<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { UPGRADE_PATHS } from '~/data/locales/routes'
import { protectionCopy } from '~/data/locales/protection'
import { upgradeCopy } from '~/data/locales/upgrade'
import { readMinerLink } from '~/utils/minerLink'

const { locale, formats, copy: siteCopy } = useSiteLocale()
const copy = computed(() => upgradeCopy[locale.value])
const protection = computed(() => protectionCopy[locale.value])
usePageMeta(() => copy.value.title, () => copy.value.description)

const { data } = await useFetch('/api/market', {
  key: 'upgrade-market',
  query: { for: 'upgrade' },
  deep: false,
  timeout: 10000
})
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

const { minEfficiency, maxEfficiency, maxPower, nftProfitCalculator, readMinerInputs, upgradeOptions } = useInvest(() => market.value)
const lowestEfficiency = minEfficiency()
const highestEfficiency = maxEfficiency()
const powerLimit = computed(maxPower)

// A link with a miner (?power=48&efficiency=15&discount=10) fills the form, on the server too, so the page it
// opens already shows the estimates. Fields the link leaves out, or sets out of bounds, keep the defaults. Without
// a link, a miner the visitor saved here or on the homepage replaces the defaults once the page is interactive.
const limits = { minEfficiency: lowestEfficiency, maxEfficiency: highestEfficiency, maxPower: powerLimit.value }
const { efficiency, power, discount, miner, savedMiner, forget, typed } = useRememberedMiner(
  { efficiency: highestEfficiency, power: 128, discount: 10 },
  readMinerLink(useRoute().query, limits),
  limits,
  readMinerInputs
)
const { percentOff } = useUpgradeOffer()
// Priced at the payout the page reads, which is also what each upgrade adds to under reward protection.
const options = computed(() => miner.value ? upgradeOptions(miner.value.efficiency, miner.value.power, miner.value.discount, percentOff.value) : [])
const current = computed(() => miner.value
  ? nftProfitCalculator(miner.value.efficiency, miner.value.power, miner.value.discount, market.value.rewardSatPerThDay, market.value.btcPriceUsd)
  : null)
const payout = computed(() => protection.value.upgradePayout(formats.value.number(market.value.rewardSatPerThDay, 2, 2), formats.value.money(market.value.btcPriceUsd, 0)))

const rates = computed(() => {
  const date = formats.value.date(market.value.fetchedAt)
  return market.value.source === 'live' ? copy.value.liveRates(date) : copy.value.savedRates(date)
})

const panel = 'rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 from-1600:mb-10 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:text-[28px] to-480:tracking-[-1.2px]">
        {{ copy.headingPrefix }} <span class="text-purple">{{ copy.heading }}</span>
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        {{ copy.intro }}
      </p>
    </section>

    <ReturningMiner :market="market" class="mb-8 from-1600:mb-10 to-480:mb-[25px]" />

    <div class="grid grid-cols-[310px_minmax(0,1fr)] items-start gap-6 to-1100:grid-cols-[280px_minmax(0,1fr)] to-1100:gap-[18px] to-800:grid-cols-[minmax(0,1fr)]">
      <form :class="panel" aria-labelledby="miner-title" @submit.prevent @input="typed">
        <h2 id="miner-title" class="mb-4 text-[17px] font-[550] tracking-[-.3px]">
          {{ copy.miner }}
        </h2>
        <div class="grid gap-4 to-800:grid-cols-3 to-480:grid-cols-1">
          <BaseInput
            id="upgrade-efficiency"
            v-model="efficiency"
            :label="copy.efficiency"
            :min="lowestEfficiency"
            :max="highestEfficiency"
            step="1"
            unit="W/TH"
            :hint="copy.efficiencyHint(lowestEfficiency, highestEfficiency)"
          />
          <BaseInput
            id="upgrade-power"
            v-model="power"
            :label="copy.power"
            min="1"
            :max="powerLimit"
            step="1"
            unit="TH"
          />
          <BaseInput
            id="upgrade-discount"
            v-model="discount"
            :label="copy.discount"
            min="0"
            max="100"
            step="any"
            unit="%"
          />
        </div>
        <p v-if="savedMiner" class="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-[1.5] text-dim" data-saved-miner-note>
          {{ siteCopy.returning.savedNote }}
          <button type="button" class="transition-control focus-ring rounded-sm text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text" @click="forget">
            {{ siteCopy.returning.forget }}
          </button>
        </p>
        <MinerLinkCopy id="upgrade-miner-link" :path="UPGRADE_PATHS[locale]" :miner="miner" />
      </form>

      <section :class="panel" aria-labelledby="upgrade-results-title">
        <h2 id="upgrade-results-title" class="text-[17px] font-[550] tracking-[-.3px]">
          {{ copy.estimates }}
        </h2>
        <p class="mt-1 text-[12px] leading-[1.6] text-dim">
          {{ rates }} · {{ payout }} · {{ copy.electricity }} {{ formats.money(market.kwhPriceUsd, 0, 6) }} / kWh · {{ copy.usd }}
        </p>
        <RewardProtectionNote
          v-if="current?.protected"
          class="mt-4"
          :maintenance="current.powerCostC1 + current.serviceCostC2"
          :reward="current.reward / 100000000 * market.btcPriceUsd"
          :breakeven="current.breakeven"
        />
        <UpgradeOfferNote v-if="options.length" class="mt-4" />
        <div v-if="options.length" class="focus-ring mt-4 overflow-x-auto" role="region" aria-labelledby="upgrade-results-title" tabindex="0">
          <UpgradeOptionsTable :options="options" show-miner-value />
        </div>
        <p v-if="options.length" class="mt-3 text-[12px] leading-[1.6] text-dim">
          {{ protection.tableNote }}
        </p>
        <p v-else-if="miner" class="mt-4 text-[14px] leading-[1.6] text-muted">
          {{ copy.lowestEfficiency(lowestEfficiency) }}
        </p>
        <p v-else class="mt-4 text-[14px] leading-[1.6] text-[#ffb0b6]" role="alert">
          {{ copy.validation(lowestEfficiency, highestEfficiency, formats.number(powerLimit, 0)) }}
        </p>
      </section>
    </div>

    <section class="mt-6 max-w-[760px]" aria-labelledby="upgrade-explanation-title">
      <h2 id="upgrade-explanation-title" class="text-[16px] font-medium">
        {{ copy.explanation }}
      </h2>
      <p class="mt-2 text-[14px] leading-[1.7] text-muted">
        {{ copy.steps }}
      </p>
      <p class="mt-2 text-[14px] leading-[1.7] text-muted">
        {{ copy.payback }}
      </p>
    </section>
  </div>
</template>
