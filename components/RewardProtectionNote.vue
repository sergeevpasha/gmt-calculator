<script setup lang="ts">
import { protectionCopy, protectionSources } from '~/data/locales/protection'

const { locale, formats } = useSiteLocale()

// Says a miner is under GoMining's reward protection at the payout on screen: maintenance is higher than the
// reward, so the day is received as zero. `maintenance` and `reward` are USD a day, unless `body` is false, and
// `breakeven` is the W/TH below which the miner earns at its discount (utils/rewardProtection.ts). The slot holds
// the page's protection-off figures, labelled with `off` and `offOnly` from data/locales/protection.ts.
const props = withDefaults(defineProps<{ maintenance?: number, reward?: number, breakeven: number, body?: boolean }>(), { maintenance: 0, reward: 0, body: true })
const copy = computed(() => protectionCopy[locale.value])
const sources = computed(() => protectionSources(locale.value))
const money = (value: number) => Math.abs(value) < 0.01 ? formats.value.money(value, 4) : formats.value.money(value)
const breakevenText = computed(() => props.breakeven > 0
  ? copy.value.breakeven(formats.value.number(props.breakeven, 2, 2))
  : copy.value.breakevenNone)
const link = 'transition-control focus-ring rounded-sm text-purple underline decoration-[#a68aff66] underline-offset-[3px] hover:text-text'
</script>

<template>
  <aside class="min-w-0 rounded-[14px] border border-[#9b76f040] bg-[#a37bf00d] px-5 py-[15px] text-[12px] leading-[1.6] text-muted to-480:px-4" data-reward-protection>
    <p class="flex items-center gap-2 text-[14px] font-medium text-text">
      <AppIcon name="info" class="h-4 w-4 shrink-0 text-purple" />{{ copy.title }}
    </p>
    <p class="mt-1.5">
      <template v-if="body">
        {{ copy.body(money(maintenance), money(reward)) }}
      </template>
      {{ breakevenText }}
    </p>
    <slot />
    <p class="mt-1.5 text-dim">
      {{ copy.sources }}
      <a :href="sources.docs.href" :hreflang="sources.docs.hreflang" :class="link" target="_blank" rel="noopener">{{ copy.docs }}</a>,
      <a :href="sources.app.href" :hreflang="sources.app.hreflang" :class="link" target="_blank" rel="noopener">{{ copy.app }}</a>
    </p>
  </aside>
</template>
