<script setup lang="ts">
import { minerLinkCopy } from '~/data/locales/miner-link'
import { copyText, EXAMPLE_MINER, minerLinkUrl } from '~/utils/minerLink'
import type { SavedMiner } from '~/utils/savedMiner'

// Copies a link that opens `path` with the miner on screen. The address bar is never rewritten while the visitor
// types: GA4's enhanced measurement can count history changes as page views. `miner` is null while a field
// cannot be calculated.
const props = defineProps<{ id: string, path: string, miner: SavedMiner | null }>()
const { locale } = useSiteLocale()
const copy = computed(() => minerLinkCopy[locale.value])
const link = computed(() => props.miner ? minerLinkUrl(props.path, props.miner) : '')
const example = computed(() => minerLinkUrl(props.path, EXAMPLE_MINER))
const state = ref<'idle' | 'copied' | 'failed'>('idle')

// A changed miner makes the earlier confirmation or fallback stale.
watch(link, () => { state.value = 'idle' })

async function copyLink () {
  if (!link.value) { return }
  state.value = await copyText(navigator.clipboard, link.value) ? 'copied' : 'failed'
}
</script>

<template>
  <div :id="id" class="mt-[18px] border-t border-border pt-[17px]" data-miner-link>
    <button
      type="button"
      class="transition-control focus-ring inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-transparent px-3 py-[7px] text-left text-[12px] text-muted hover:bg-[#28243b] hover:text-text disabled:cursor-not-allowed disabled:opacity-[.55] disabled:hover:bg-transparent disabled:hover:text-muted"
      :disabled="!link"
      :aria-describedby="link ? undefined : `${id}-invalid`"
      @click="copyLink"
    >
      <AppIcon name="link" class="h-[14px] w-[14px] shrink-0 text-purple" />{{ copy.copy }}
    </button>
    <p aria-live="polite" class="text-[12px] leading-[1.5]">
      <span v-if="state === 'copied'" class="mt-2 block text-green">{{ copy.copied }}</span>
      <span v-else-if="state === 'failed'" class="mt-2 block text-dim">{{ copy.failed }}</span>
    </p>
    <input
      v-if="state === 'failed'"
      :value="link"
      readonly
      class="mt-2 block h-9 w-full min-w-0 rounded-lg border border-[#343646] bg-[#0f111a] px-3 text-[12px] text-text focus:border-purple focus:outline-none"
      :aria-label="copy.copy"
      @focus="($event.target as HTMLInputElement).select()"
    >
    <p v-if="!link" :id="`${id}-invalid`" class="mt-2 text-[12px] leading-[1.5] text-dim">
      {{ copy.invalid }}
    </p>
    <p class="mt-3 text-[12px] leading-[1.6] text-dim">
      {{ copy.example }} <code class="font-sans text-label [overflow-wrap:anywhere]">{{ example }}</code>
    </p>
  </div>
</template>
