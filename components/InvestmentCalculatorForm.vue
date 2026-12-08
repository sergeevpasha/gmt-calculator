<script setup lang="ts">
import { INVESTMENT_BUDGETS, useInvest } from '~/composables/useInvest'
import type { MiningEstimate } from '~/composables/useInvest'
import type { MarketData } from '~/data/gomining'

const { copy, formats } = useSiteLocale()

// `reward` is null while its field is empty, which is not the same as a reward of zero.
const props = defineProps<{ btcPrice: number, reward: number | null, market: MarketData }>()
const { bestOption, cheapestTerahash, minEfficiency, maxEfficiency } = useInvest(() => props.market)
const moneyToSpend = ref<number | ''>(1000)
const userDiscount = ref<number | ''>(10)
// 0 compares every efficiency level and picks the most profitable miner.
const efficiency = ref(0)
const efficiencyLevels = computed(() => Array.from({ length: maxEfficiency() - minEfficiency() + 1 }, (_, index) => minEfficiency() + index))
const efficiencyOptions = computed(() => [{ value: 0, label: copy.value.investment.mostProfitable }, ...efficiencyLevels.value])
const result = ref<MiningEstimate | null>(null)
const calculatedInvestment = ref(1000)
const error = ref('')
const calculatedBtcPrice = ref(props.btcPrice)

// Inputs that cannot be estimated, such as a field halfway through being retyped, keep the last estimate on screen
// and say what to fix.
function calculate () {
  const investment = moneyToSpend.value
  const discount = userDiscount.value
  if (investment === '' || investment < 1 || investment > 1000000 || discount === '' || discount < 0 || discount > 100) {
    error.value = copy.value.investment.invalidBudget
    return
  }
  if (props.btcPrice <= 0 || props.btcPrice > 10000000 || props.reward === null || props.reward < 0 || props.reward > 1000000) {
    error.value = copy.value.investment.invalidMarket
    return
  }
  const estimate = bestOption(investment, props.btcPrice, props.reward, discount, efficiency.value)
  if (estimate.power === 0) {
    const cheapest = cheapestTerahash(efficiency.value)
    const price = formats.value.money(cheapest.price)
    const quote = efficiency.value ? copy.value.investment.cheapestAtEfficiency(cheapest.efficiency, price) : copy.value.investment.cheapest(cheapest.efficiency, price)
    error.value = copy.value.investment.invalidPrice(quote)
    return
  }
  error.value = ''
  calculatedBtcPrice.value = props.btcPrice
  calculatedInvestment.value = investment
  result.value = estimate
}

// Recalculates whenever anything it reads changes: the fields above, the market assumptions or GoMining's data.
watchEffect(calculate)
</script>
<template>
  <div class="grid grid-cols-[355px_minmax(0,1fr)] gap-6 [align-items:start] to-1100:grid-cols-[310px_minmax(0,1fr)] to-1100:gap-[18px] to-800:grid-cols-[1fr]">
    <form class="rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-5">
      <div class="mb-[7px] flex items-center gap-2.5">
        <AppIcon name="settings" class="h-[19px] w-[19px] text-purple" /><h2 class="text-[17px] font-[550] tracking-[-.3px]">
          {{ copy.investment.heading }}
        </h2>
      </div>
      <p class="text-[16px] leading-[1.6] text-muted">
        {{ copy.investment.intro }}
      </p>
      <div class="mb-6 mt-[26px] flex flex-col gap-[23px] to-800:grid to-800:grid-cols-[1fr_1fr] to-800:gap-5 to-480:grid-cols-[1fr] to-480:gap-x-[13px] to-480:gap-y-[19px]">
        <div class="to-800:col-span-full">
          <BaseInput
            id="investment-amount"
            v-model="moneyToSpend"
            :label="copy.investment.amount"
            min="1"
            max="1000000"
            step="any"
            :unit="copy.investment.currency"
          >
            <template #prefix>
              $
            </template>
          </BaseInput>
          <div class="mt-2.5 grid grid-cols-[repeat(4,1fr)] gap-[7px]" :aria-label="copy.investment.presets">
            <button
              v-for="amount in INVESTMENT_BUDGETS"
              :key="amount"
              type="button"
              class="transition-control focus-ring min-h-[34px] rounded-md border py-[7px] text-[12px] hover:border-[#684d9c] hover:bg-[#27203b] hover:text-[#c2acff]"
              :class="moneyToSpend === amount ? 'border-[#684d9c] bg-[#27203b] text-[#c2acff]' : 'border-border bg-[#1c1e2b] text-muted'"
              :aria-pressed="moneyToSpend === amount"
              @click="moneyToSpend = amount"
            >
              {{ formats.money(amount, 0) }}
            </button>
          </div>
        </div>
        <BaseSelect id="investment-efficiency" v-model="efficiency" :label="copy.investment.efficiency" :options="efficiencyOptions" unit="W / TH" />
        <BaseInput
          id="investment-discount"
          v-model="userDiscount"
          :label="copy.investment.discount"
          min="0"
          max="100"
          step="any"
          unit="%"
        >
          <template #label-extra>
            <span class="rounded bg-[#a68aff12] px-1.5 py-0.5 text-[12px] text-[#b4a1e0] to-480:hidden">{{ copy.investment.maintenance }}</span>
          </template>
        </BaseInput>
      </div>
      <p v-if="error" class="mb-[15px] text-[14px] leading-[1.5] text-[#ffb0b6]" role="alert">
        {{ error }}
      </p>
      <div class="mt-[23px] flex gap-[11px] border-t border-border pt-[19px] to-800:mt-[18px] to-800:pt-4">
        <AppIcon name="bolt" class="mt-0.5 h-[17px] w-[17px] shrink-0 text-purple" /><p class="text-[12px] leading-[1.7] text-muted">
          <strong class="mb-[3px] block font-medium text-[#d0cddd]">{{ copy.investment.selection }}</strong>{{ copy.investment.selectionDetails(minEfficiency(), maxEfficiency()) }}
        </p>
      </div>
    </form>
    <CalculatorResults
      :result="result"
      :investment="calculatedInvestment"
      :btc-price="calculatedBtcPrice"
      :stale="error !== ''"
      id-prefix="investment"
    />
  </div>
</template>
