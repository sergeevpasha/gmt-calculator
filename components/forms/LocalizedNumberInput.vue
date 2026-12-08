<script setup lang="ts">
import { parseDecimalInput } from '~/data/locales/format'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ preserveInvalid?: boolean }>()
const model = defineModel<number | string>({ required: true })
const { locale, formats } = useSiteLocale()
const draft = ref<string | null>(null)
const inputFormat = computed(() => new Intl.NumberFormat(formats.value.language, { useGrouping: false, maximumSignificantDigits: 21 }))
const value = computed(() => draft.value ?? (typeof model.value === 'number' ? inputFormat.value.format(model.value) : model.value))
const parse = (value: string) => parseDecimalInput(value, locale.value, props.preserveInvalid)

watch(model, (next) => {
  if (draft.value !== null && parse(draft.value) !== next) {
    draft.value = null
  }
})

function edit (event: Event) {
  draft.value = (event.target as HTMLInputElement).value
  model.value = parse(draft.value)
}
</script>
<template>
  <input v-if="locale === 'en'" v-model="model" v-bind="$attrs" type="number">
  <input
    v-else
    v-bind="$attrs"
    :value="value"
    :aria-invalid="props.preserveInvalid && typeof model === 'string' && model !== '' ? 'true' : undefined"
    type="text"
    @input="edit"
    @blur="draft = null"
  >
</template>
