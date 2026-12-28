import type { MinerLimits, SavedMiner } from '~/utils/savedMiner'

type Field = number | ''

// A calculator form that remembers the visitor's miner the way the homepage NFT calculator does, through the same
// saved miner (useSavedMiner), so each page restores what the other saved. The fields start from the page's
// defaults, or from a link's miner, on the server and in the browser alike, so the server-rendered page is the
// same for every visitor and crawler. Once the page is interactive the saved miner replaces the defaults, unless a
// link's miner is on screen. Only the visitor's own entry is saved, after they type in the form: the form calls
// `typed` from its input event. Forgetting the miner, here or in the returning view, puts the defaults back.
// `read` turns the fields into a miner, or null while they cannot be calculated; only such a miner is saved.
export function useRememberedMiner (defaults: SavedMiner, link: Partial<SavedMiner> | null, limits: MinerLimits, read: (efficiency: Field, power: Field, discount: Field) => SavedMiner | null) {
  const { miner: savedMiner, linked, restore, save, forget } = useSavedMiner()
  const start = { ...defaults, ...link }
  const efficiency = ref<Field>(start.efficiency)
  const power = ref<Field>(start.power)
  const discount = ref<Field>(start.discount)
  const miner = computed(() => read(efficiency.value, power.value, discount.value))
  const edited = ref(false)

  linked.value = Boolean(link)
  onBeforeUnmount(() => { linked.value = false })

  function fill (value: SavedMiner) {
    efficiency.value = value.efficiency
    power.value = value.power
    discount.value = value.discount
  }

  onMounted(() => {
    const saved = restore(limits)
    if (saved) { fill(saved) }
  })

  watch([miner, edited], ([value, typed]) => {
    if (typed && value) { save(value) }
  })

  watch(savedMiner, (value) => {
    if (value) { return }
    edited.value = false
    fill(defaults)
  })

  return { efficiency, power, discount, miner, savedMiner, forget, typed: () => { edited.value = true } }
}
