<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import type { MiningEstimate, UpgradeOption } from '~/composables/useInvest'
import type { MarketData } from '~/data/gomining'
import { HOME_PATHS } from '~/data/locales/routes'
import type { SavedMiner } from '~/utils/savedMiner'

const { copy, formats, locale } = useSiteLocale()

// `reward` is null while its field is empty, which is not the same as a reward of zero. `link` holds the fields a
// link to the page set, already checked against the calculator's bounds (utils/minerLink.ts).
const props = defineProps<{ btcPrice: number, reward: number | null, market: MarketData, link?: Partial<SavedMiner> | null }>()
const { nftProfitCalculator, upgradeOptions, readMinerInputs, minEfficiency, maxEfficiency, maxPower } = useInvest(() => props.market)
const { percentOff } = useUpgradeOffer()
const { miner: savedMiner, linked, restore, save, forget } = useSavedMiner()
const lowestEfficiency = computed(() => minEfficiency())
const highestEfficiency = computed(() => maxEfficiency())
const powerLimit = computed(() => maxPower())
const soldEfficiency = computed(() => props.market.referenceEfficiency)
const DEFAULT_MINER = { efficiency: 15, power: 1, discount: 10 }
// A link's miner is rendered on the server as well, so the page it opens already shows its estimate. Fields the
// link leaves out keep the defaults.
const start = { ...DEFAULT_MINER, ...props.link }
const selectedNftEfficiency = ref<number | ''>(start.efficiency)
const selectedNftPower = ref<number | ''>(start.power)
const nftUserDiscount = ref<number | ''>(start.discount)
linked.value = Boolean(props.link)
onBeforeUnmount(() => { linked.value = false })
// What the copy-link control shares: the fields on screen, while they can be calculated.
const shownMiner = computed(() => readMinerInputs(selectedNftEfficiency.value, selectedNftPower.value, nftUserDiscount.value))
// Set once the visitor types in a field: the defaults are not their miner, so only their own entry is saved.
const edited = ref(false)
const result = ref<MiningEstimate | null>(null)
const upgrades = ref<UpgradeOption[]>([])
const investment = computed(() => result.value ? result.value.price : 0)
const error = ref('')
const calculatedBtcPrice = ref(props.btcPrice)

// Inputs that cannot be estimated, such as a field halfway through being retyped, keep the last estimate on screen
// and say what to fix.
function calculate () {
  const miner = readMinerInputs(selectedNftEfficiency.value, selectedNftPower.value, nftUserDiscount.value)
  if (!miner) {
    error.value = copy.value.nft.invalidMiner(lowestEfficiency.value, highestEfficiency.value, formats.value.number(powerLimit.value))
    return
  }
  if (props.btcPrice <= 0 || props.btcPrice > 10000000 || props.reward === null || props.reward < 0 || props.reward > 1000000) {
    error.value = copy.value.investment.invalidMarket
    return
  }
  error.value = ''
  calculatedBtcPrice.value = props.btcPrice
  const { efficiency, power, discount } = miner
  result.value = nftProfitCalculator(efficiency, power, discount, props.reward, props.btcPrice)
  // The upgrades add what lifts the payout on screen, so they follow the reward and BTC price fields.
  upgrades.value = upgradeOptions(efficiency, power, discount, percentOff.value, { satoshiReward: props.reward, btcPrice: props.btcPrice })
  if (edited.value) { save(miner) }
}

function fill ({ efficiency, power, discount }: typeof DEFAULT_MINER) {
  selectedNftEfficiency.value = efficiency
  selectedNftPower.value = power
  nftUserDiscount.value = discount
}

// A miner saved on an earlier visit replaces the defaults once the page is interactive, unless a link's miner is
// on screen. The server never reads the saved miner, so the HTML is the same for every visitor and crawler.
onMounted(() => {
  const saved = restore({ minEfficiency: lowestEfficiency.value, maxEfficiency: highestEfficiency.value, maxPower: powerLimit.value })
  if (saved) { fill(saved) }
})

// Forgetting the miner, here or in the returning view, puts the calculator back to what a new visitor sees.
watch(savedMiner, (value) => {
  if (value) { return }
  edited.value = false
  fill(DEFAULT_MINER)
})

// Recalculates whenever anything it reads changes: the fields above, the market assumptions, GoMining's data or
// the upgrade promo code.
watchEffect(calculate)
</script>
<template>
  <div class="grid grid-cols-[355px_minmax(0,1fr)] gap-6 [align-items:start] to-1100:grid-cols-[310px_minmax(0,1fr)] to-1100:gap-[18px] to-800:grid-cols-1">
    <form class="rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-5" @input="edited = true">
      <div class="mb-[7px] flex items-center gap-2.5">
        <AppIcon name="chip" class="h-[19px] w-[19px] text-purple" /><h2 class="text-[17px] font-[550] tracking-[-.3px]">
          {{ copy.nft.heading }}
        </h2>
      </div>
      <p class="text-[16px] leading-[1.6] text-muted">
        {{ copy.nft.intro }}
      </p>
      <div class="mb-6 mt-[26px] flex flex-col gap-[23px] to-800:grid to-800:grid-cols-[1fr_1fr] to-800:gap-5 to-480:grid-cols-[1fr] to-480:gap-x-[13px] to-480:gap-y-[19px]">
        <BaseInput
          id="nft-efficiency"
          v-model="selectedNftEfficiency"
          :label="copy.nft.efficiency"
          :min="lowestEfficiency"
          :max="highestEfficiency"
          step="1"
          unit="W / TH"
          :hint="copy.nft.efficiencyHint(lowestEfficiency, highestEfficiency)"
        />
        <BaseInput
          id="nft-power"
          v-model="selectedNftPower"
          :label="copy.nft.power"
          min="1"
          :max="powerLimit"
          step="1"
          unit="TH"
        />
        <BaseInput
          id="nft-discount"
          v-model="nftUserDiscount"
          :label="copy.investment.discount"
          min="0"
          max="100"
          step="any"
          unit="%"
        />
      </div>
      <p v-if="savedMiner" class="mb-[15px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-[1.5] text-dim" data-saved-miner-note>
        {{ copy.returning.savedNote }}
        <button type="button" class="transition-control focus-ring rounded-sm text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text" @click="forget">
          {{ copy.returning.forget }}
        </button>
      </p>
      <p v-if="error" class="mb-[15px] text-[14px] leading-[1.5] text-[#ffb0b6]" role="alert">
        {{ error }}
      </p>
      <div class="mt-[23px] flex gap-[11px] border-t border-border pt-[19px] to-800:mt-[18px] to-800:pt-4">
        <AppIcon name="bolt" class="mt-0.5 h-[17px] w-[17px] shrink-0 text-purple" /><p class="text-[12px] leading-[1.7] text-muted">
          <strong class="mb-[3px] block font-medium text-[#d0cddd]">{{ copy.nft.whatEfficiencyMeans }}</strong>{{ copy.nft.efficiencyDetails(soldEfficiency) }}
        </p>
      </div>
      <MinerLinkCopy id="nft-miner-link" :path="HOME_PATHS[locale]" :miner="shownMiner" />
    </form>
    <CalculatorResults
      :result="result"
      :investment="investment"
      :btc-price="calculatedBtcPrice"
      :stale="error !== ''"
      :upgrades="upgrades"
      id-prefix="nft"
      nft
    />
  </div>
</template>
