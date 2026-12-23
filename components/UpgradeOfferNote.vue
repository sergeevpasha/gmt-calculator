<script setup lang="ts">
// Shown beside an upgrade table while GoMining runs an upgrade promo code (data/offers.ts): what the
// code takes off, when it ends, and a switch between prices with the code and list prices.
const { copy, formats } = useSiteLocale()
const { offer, listPrices } = useUpgradeOffer()

const text = computed(() => {
  if (!offer.value) { return '' }
  const { code, percentOff, endsAt } = offer.value
  const percent = new Intl.NumberFormat(formats.value.language, { style: 'percent', maximumFractionDigits: 2 }).format(percentOff / 100)
  const date = formats.value.date(endsAt, { day: 'numeric', month: 'long', year: 'numeric' })
  const time = new Date(endsAt).toISOString().slice(11, 16)
  return copy.value.upgradeTable.offer(code, percent, copy.value.upgradeTable.offerEnd(date, time))
})
</script>

<template>
  <div v-if="offer" class="rounded-[10px] border border-[#41334f] bg-[#1c1729] px-3.5 py-2.5 text-[12px] leading-[1.6] text-muted" data-upgrade-offer>
    <p>
      {{ text }}
      {{ listPrices ? copy.upgradeTable.offerListPrices : copy.upgradeTable.offerApplied }}
      <a :href="offer.url" class="text-[#b599ff] underline underline-offset-2" target="_blank" rel="noopener">{{ copy.upgradeTable.offerLink }}</a>
    </p>
    <button
      type="button"
      class="focus-ring mt-2 rounded-[7px] border border-[#41334f] px-2.5 py-1 text-[12px] text-[#d5cce9] hover:border-purple"
      @click="listPrices = !listPrices"
    >
      {{ listPrices ? copy.upgradeTable.applyCode(offer.code) : copy.upgradeTable.showListPrices }}
    </button>
  </div>
</template>
