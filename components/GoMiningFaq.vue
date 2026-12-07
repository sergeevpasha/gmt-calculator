<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import type { FaqItem, FaqText } from '~/data/faq'

// The answers come from buildFaq, the same list the page's FAQPage structured data is made from, so this only
// lays them out: paragraphs, lists and links, and no words of its own inside an answer.
defineProps<{ items: FaqItem[] }>()

const linkClass = 'focus-ring rounded-sm text-[#b9a6f5] underline decoration-[#b9a6f566] underline-offset-2 hover:text-text hover:decoration-current'
// Text and links rendered back to back. In a template, the line breaks the linter wants around each piece would
// turn into spaces before full stops and commas.
const RichText: FunctionalComponent<{ text: FaqText }> = props => props.text.map(part => typeof part === 'string'
  ? part
  : h('a', { href: part.href, class: linkClass, target: '_blank', rel: 'noopener' }, part.text))
</script>
<template>
  <section class="mt-6 rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]" aria-labelledby="faq-title">
    <div class="flex items-center gap-[13px]">
      <span class="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-[#202030] text-[#ada1cc] to-480:hidden"><AppIcon name="info" class="h-5 w-5" /></span>
      <div class="min-w-0 flex-1">
        <h2 id="faq-title" class="text-[14px] font-[550]">
          GoMining questions, answered
        </h2>
        <p class="mt-1 text-[12px] text-dim">
          Short answers, using the payout and fees shown above. GoMining's own documentation is linked for the rules it sets.
        </p>
      </div>
    </div>

    <div class="mt-5 grid grid-cols-2 gap-x-[26px] gap-y-[22px] to-800:grid-cols-1 to-800:gap-y-[18px]">
      <article v-for="item in items" :id="`faq-${item.id}`" :key="item.id" class="min-w-0 border-t border-border pt-[15px]" :aria-labelledby="`faq-${item.id}-question`">
        <h3 :id="`faq-${item.id}-question`" class="mb-2 text-[14px] font-[550] text-label">
          {{ item.question }}
        </h3>
        <template v-for="(block, index) in item.answer" :key="index">
          <p v-if="'paragraph' in block" class="mt-2 text-[13px] leading-[1.7] text-muted [overflow-wrap:anywhere] first-of-type:mt-0">
            <RichText :text="block.paragraph" />
          </p>
          <ul v-else class="mt-2 list-disc space-y-1.5 pl-5 text-[13px] leading-[1.7] text-muted marker:text-dim [overflow-wrap:anywhere]">
            <li v-for="(entry, entryIndex) in block.list" :key="entryIndex">
              <RichText :text="entry" />
            </li>
          </ul>
        </template>
      </article>
    </div>
  </section>
</template>
