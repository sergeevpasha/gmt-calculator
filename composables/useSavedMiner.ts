import { clearSavedMiner, readSavedMiner, storeMiner } from '~/utils/savedMiner'
import type { MinerLimits, SavedMiner } from '~/utils/savedMiner'

const localStore = () => {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

// The visitor's own miner, shared by the NFT calculator and the returning view. Everything starts empty, on the
// server too, so the server-rendered page is the same with or without a saved miner; the browser restores it from
// localStorage after hydration. `returning` says the miner was already saved when this page loaded. `linked` says
// the calculator opened with a miner from a link, which wins for that load: the saved miner is then neither filled
// in nor shown, and stays as it is until the visitor types.
export function useSavedMiner () {
  const miner = useState<SavedMiner | null>('saved-miner', () => null)
  const returning = useState('saved-miner-returning', () => false)
  const restored = useState('saved-miner-restored', () => false)
  const linked = useState('saved-miner-linked', () => false)

  // Reads localStorage once per page, whichever component asks first. Call it from onMounted only.
  function restore (limits: MinerLimits) {
    // Not marked as restored, so a later page without a link still finds the saved miner.
    if (linked.value) { return null }
    if (!restored.value) {
      restored.value = true
      miner.value = readSavedMiner(localStore(), limits)
      returning.value = miner.value !== null
    }
    return miner.value
  }

  function save (value: SavedMiner) {
    const current = miner.value
    if (current && current.efficiency === value.efficiency && current.power === value.power && current.discount === value.discount) { return }
    miner.value = { ...value }
    storeMiner(localStore(), value)
  }

  function forget () {
    miner.value = null
    returning.value = false
    clearSavedMiner(localStore())
  }

  return { miner, returning, linked, restore, save, forget }
}
