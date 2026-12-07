<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'

usePageMeta(
  'GoMining Upgrade Calculator · Costs, Savings and Payback',
  'Compare GoMining efficiency upgrade costs, daily electricity savings, payback and miner value. Enter your W/TH, mining power and maintenance discount.'
)

const { market, status, refresh } = useMarketData()
const { minEfficiency, maxEfficiency, maxPower, readMinerInputs, upgradeOptions } = useInvest(() => market.value)
const lowestEfficiency = minEfficiency()
const highestEfficiency = maxEfficiency()
const powerLimit = computed(maxPower)

const efficiency = ref<number | ''>(highestEfficiency)
const power = ref<number | ''>(128)
const discount = ref<number | ''>(10)
const miner = computed(() => readMinerInputs(efficiency.value, power.value, discount.value))
const options = computed(() => miner.value ? upgradeOptions(miner.value.efficiency, miner.value.power, miner.value.discount) : [])

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const rates = computed(() => status.value === 'live' ? 'Live GoMining rates' : `Saved GoMining rates from ${date.format(new Date(market.value.fetchedAt))}`)

// Start with the same bundled rates as the home page so the first render already has estimates.
onMounted(refresh)

const panel = 'rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 from-1600:mb-10 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:text-[28px] to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">upgrade calculator</span>
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        See what it costs to improve your miner's energy efficiency, how much you save on electricity each day, and when the upgrade pays for itself.
      </p>
    </section>

    <div class="grid grid-cols-[310px_minmax(0,1fr)] items-start gap-6 to-1100:grid-cols-[280px_minmax(0,1fr)] to-1100:gap-[18px] to-800:grid-cols-[minmax(0,1fr)]">
      <form :class="panel" aria-labelledby="miner-title" @submit.prevent>
        <h2 id="miner-title" class="mb-4 text-[17px] font-[550] tracking-[-.3px]">
          Your miner
        </h2>
        <div class="grid gap-4 to-800:grid-cols-3 to-480:grid-cols-1">
          <BaseInput
            id="upgrade-efficiency"
            v-model="efficiency"
            label="Current efficiency"
            :min="lowestEfficiency"
            :max="highestEfficiency"
            step="1"
            unit="W/TH"
            :hint="`Whole numbers from ${lowestEfficiency} to ${highestEfficiency}`"
          />
          <BaseInput
            id="upgrade-power"
            v-model="power"
            label="Mining power"
            min="1"
            :max="powerLimit"
            step="1"
            unit="TH"
          />
          <BaseInput
            id="upgrade-discount"
            v-model="discount"
            label="Maintenance discount"
            min="0"
            max="100"
            step="any"
            unit="%"
          />
        </div>
      </form>

      <section :class="panel" aria-labelledby="upgrade-results-title">
        <h2 id="upgrade-results-title" class="text-[17px] font-[550] tracking-[-.3px]">
          Upgrade estimates
        </h2>
        <p class="mt-1 text-[12px] leading-[1.6] text-dim">
          {{ rates }} · Electricity ${{ market.kwhPriceUsd }} / kWh · Amounts in USD
        </p>
        <div v-if="options.length" class="focus-ring mt-4 overflow-x-auto" role="region" aria-labelledby="upgrade-results-title" tabindex="0">
          <UpgradeOptionsTable :options="options" show-miner-value />
        </div>
        <p v-else-if="miner" class="mt-4 text-[14px] leading-[1.6] text-muted">
          {{ lowestEfficiency }} W/TH is the most efficient level this calculator covers.
        </p>
        <p v-else class="mt-4 text-[14px] leading-[1.6] text-[#ffb0b6]" role="alert">
          Enter a whole-number efficiency from {{ lowestEfficiency }} to {{ highestEfficiency }} W/TH, a whole-number power from 1 to {{ powerLimit.toLocaleString('en-US') }} TH, and a discount from 0% to 100%.
        </p>
      </section>
    </div>

    <section class="mt-6 max-w-[760px]" aria-labelledby="upgrade-explanation-title">
      <h2 id="upgrade-explanation-title" class="text-[16px] font-medium">
        How efficiency upgrades work
      </h2>
      <p class="mt-2 text-[14px] leading-[1.7] text-muted">
        A lower W/TH means your miner uses less electricity for the same mining power. GoMining charges a price per TH for each step you cross. Upgrading from 20 to 18 W/TH adds the charges for both steps.
      </p>
      <p class="mt-2 text-[14px] leading-[1.7] text-muted">
        A larger maintenance discount lowers your electricity bill, so the upgrade saves you less each day. Payback divides the upgrade cost by the daily saving at the displayed rates. Miner value estimates the price of a GoMining miner at the same power and the upgraded efficiency.
      </p>
    </section>
  </div>
</template>
